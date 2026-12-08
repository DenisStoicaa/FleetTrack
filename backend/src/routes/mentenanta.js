import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaMentenanta } from "../validation.js";
import { tirPropriu } from "./proprietate.js";

// mergeParams: vede și :id-ul tirului din /tiruri/:id/mentenanta
const router = Router({ mergeParams: true });

const SELECT_LUCRARE = `
  SELECT id, tir_id, DATE_FORMAT(data, '%Y-%m-%d') AS data, tip, cost, observatii, created_at
  FROM mentenanta
`;

// mysql2 întoarce DECIMAL ca text ("2450.00"), pentru precizie; în JSON trimitem număr
function mapLucrare(row) {
  return { ...row, cost: Number(row.cost) };
}

// GET /tiruri/:id/mentenanta (cele mai noi primele)
router.get("/", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const [rows] = await pool.query(
    `${SELECT_LUCRARE} WHERE tir_id = ? ORDER BY data DESC, id DESC`,
    [tirId]
  );
  res.json(rows.map(mapLucrare));
});

// POST /tiruri/:id/mentenanta
router.post("/", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const { erori, date } = valideazaMentenanta(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const [result] = await pool.query(
    "INSERT INTO mentenanta (tir_id, data, tip, cost, observatii) VALUES (?, ?, ?, ?, ?)",
    [tirId, date.data, date.tip, date.cost, date.observatii]
  );
  const [rows] = await pool.query(`${SELECT_LUCRARE} WHERE id = ?`, [result.insertId]);
  res.status(201).json(mapLucrare(rows[0]));
});

// DELETE /tiruri/:id/mentenanta/:lucrareId
router.delete("/:lucrareId", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const lucrareId = parseId(req.params.lucrareId);
  if (!lucrareId) return res.status(400).json({ error: "Id invalid" });
  const [result] = await pool.query("DELETE FROM mentenanta WHERE id = ? AND tir_id = ?", [
    lucrareId,
    tirId,
  ]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "Lucrarea nu există" });
  }
  res.status(204).end();
});

export default router;
