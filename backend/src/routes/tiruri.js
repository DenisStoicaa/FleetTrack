import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaTir } from "../validation.js";
import { idSofer } from "./soferi.js";
import curseRouter from "./curse.js";
import mentenantaRouter from "./mentenanta.js";

const router = Router();

// Istoricul curselor și mentenanța unui tir: /tiruri/:id/curse, /tiruri/:id/mentenanta
router.use("/:id/curse", curseRouter);
router.use("/:id/mentenanta", mentenantaRouter);

// Regula de proprietate: fiecare interogare filtrează după req.user.id,
// adică după id-ul din token, niciodată după un user_id trimis de client.

// JOIN cu categorii, ca răspunsul să conțină și numele rutei, și cu soferi, pentru
// numele șoferului. c.nume AS category și s.nume AS driver: frontendul afișează în
// continuare tir.category ("EU", ...) și tir.driver, ca înainte.
const SELECT_TIR = `
  SELECT t.id, t.name, s.nume AS driver, t.sofer_id, t.destination, t.trailerType,
         t.arrived, t.categorie_id, c.nume AS category, t.created_at
  FROM tiruri t
  JOIN soferi s ON s.id = t.sofer_id
  LEFT JOIN categorii c ON c.id = t.categorie_id
`;

// MariaDB întoarce BOOLEAN ca 0 sau 1
function mapTir(row) {
  return { ...row, arrived: Boolean(row.arrived) };
}

async function getTir(id, userId) {
  const [rows] = await pool.query(
    `${SELECT_TIR} WHERE t.id = ? AND t.user_id = ?`,
    [id, userId]
  );
  return rows.length ? mapTir(rows[0]) : null;
}

// Validează :id și încarcă tirul, sau răspunde cu 400 / 404
async function loadTir(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  const tir = await getTir(id, req.user.id);
  if (!tir) {
    res.status(404).json({ error: "Tirul nu există" });
    return null;
  }
  return tir;
}

// GET /tiruri (în ordinea adăugării, ca „Ordinea adăugării” din interfață)
router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_TIR} WHERE t.user_id = ? ORDER BY t.id ASC`,
    [req.user.id]
  );
  res.json(rows.map(mapTir));
});

// GET /tiruri/:id
router.get("/:id", async (req, res) => {
  const tir = await loadTir(req, res);
  if (tir) res.json(tir);
});

// POST /tiruri
router.post("/", async (req, res) => {
  const { erori, date } = valideazaTir(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  // șoferul se dă după nume: dacă dispecerul nu îl are încă, se adaugă în tabela soferi
  const soferId = await idSofer(req.user.id, date.driver);
  // Semnele de întrebare țin datele în afara textului SQL: fără SQL injection
  const [result] = await pool.query(
    `INSERT INTO tiruri (user_id, categorie_id, sofer_id, name, destination, trailerType, arrived)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      date.categorie_id,
      soferId,
      date.name,
      date.destination,
      date.trailerType,
      date.arrived,
    ]
  );
  // se întoarce ce este în baza de date (cu numele categoriei), nu ce s-a trimis
  res.status(201).json(await getTir(result.insertId, req.user.id));
});

// PATCH /tiruri/:id (modificare parțială)
router.patch("/:id", async (req, res) => {
  const tir = await loadTir(req, res);
  if (!tir) return;
  const { erori, date } = valideazaTir(req.body ?? {}, { partial: true });
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  // numele șoferului devine sofer_id (șoferul se creează dacă nu există)
  if (date.driver !== undefined) {
    date.sofer_id = await idSofer(req.user.id, date.driver);
    delete date.driver;
  }
  // numele coloanelor vin din cheile acceptate de valideazaTir, nu din ce trimite clientul
  const coloane = Object.keys(date);
  if (coloane.length === 0) {
    return res.status(400).json({ error: "Nimic de actualizat" });
  }
  const set = coloane.map((col) => `${col} = ?`).join(", ");
  await pool.query(
    `UPDATE tiruri SET ${set} WHERE id = ? AND user_id = ?`,
    [...coloane.map((col) => date[col]), tir.id, req.user.id]
  );
  res.json(await getTir(tir.id, req.user.id));
});

// DELETE /tiruri/:id
router.delete("/:id", async (req, res) => {
  const tir = await loadTir(req, res);
  if (!tir) return;
  await pool.query("DELETE FROM tiruri WHERE id = ? AND user_id = ?", [
    tir.id,
    req.user.id,
  ]);
  res.status(204).end();
});

export default router;
