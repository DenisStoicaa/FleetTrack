import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaSofer } from "../validation.js";

const router = Router();

// Regula de proprietate: ca la tiruri, fiecare interogare filtrează după req.user.id.

// Lista cu numărul de tiruri alocate fiecărui șofer
const SELECT_SOFER = `
  SELECT s.id, s.nume, s.telefon, s.permis, s.created_at, COUNT(t.id) AS nr_tiruri
  FROM soferi s
  LEFT JOIN tiruri t ON t.sofer_id = s.id
`;

// Id-ul șoferului cu acest nume al dispecerului; dacă nu există, se adaugă.
// UNIQUE (user_id, nume) + LAST_INSERT_ID(id): o singură interogare, fără duplicate
// nici când două cereri vin deodată.
export async function idSofer(userId, nume) {
  const [result] = await pool.query(
    `INSERT INTO soferi (user_id, nume) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
    [userId, nume]
  );
  return result.insertId;
}

async function getSofer(id, userId) {
  const [rows] = await pool.query(
    `${SELECT_SOFER} WHERE s.id = ? AND s.user_id = ? GROUP BY s.id`,
    [id, userId]
  );
  return rows[0] ?? null;
}

async function loadSofer(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  const sofer = await getSofer(id, req.user.id);
  if (!sofer) {
    res.status(404).json({ error: "Șoferul nu există" });
    return null;
  }
  return sofer;
}

// GET /soferi
router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_SOFER} WHERE s.user_id = ? GROUP BY s.id ORDER BY s.nume`,
    [req.user.id]
  );
  res.json(rows);
});

// GET /soferi/:id
router.get("/:id", async (req, res) => {
  const sofer = await loadSofer(req, res);
  if (sofer) res.json(sofer);
});

// POST /soferi
router.post("/", async (req, res) => {
  const { erori, date } = valideazaSofer(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const [result] = await pool.query(
    "INSERT INTO soferi (user_id, nume, telefon, permis) VALUES (?, ?, ?, ?)",
    [req.user.id, date.nume, date.telefon, date.permis]
  );
  res.status(201).json(await getSofer(result.insertId, req.user.id));
});

// PATCH /soferi/:id
router.patch("/:id", async (req, res) => {
  const sofer = await loadSofer(req, res);
  if (!sofer) return;
  const { erori, date } = valideazaSofer(req.body ?? {}, { partial: true });
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const coloane = Object.keys(date); // doar nume, telefon, permis
  if (coloane.length === 0) {
    return res.status(400).json({ error: "Nimic de actualizat" });
  }
  const set = coloane.map((col) => `${col} = ?`).join(", ");
  await pool.query(`UPDATE soferi SET ${set} WHERE id = ? AND user_id = ?`, [
    ...coloane.map((col) => date[col]),
    sofer.id,
    req.user.id,
  ]);
  res.json(await getSofer(sofer.id, req.user.id));
});

// DELETE /soferi/:id (refuzat cu 409 dacă șoferul are tiruri: cheia străină e RESTRICT)
router.delete("/:id", async (req, res) => {
  const sofer = await loadSofer(req, res);
  if (!sofer) return;
  await pool.query("DELETE FROM soferi WHERE id = ? AND user_id = ?", [sofer.id, req.user.id]);
  res.status(204).end();
});

export default router;
