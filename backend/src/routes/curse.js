import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaCursa } from "../validation.js";
import { tirPropriu } from "./proprietate.js";

// mergeParams: vede și :id-ul tirului din /tiruri/:id/curse
const router = Router({ mergeParams: true });

// DATE_FORMAT: datele pleacă spre client ca text AAAA-LL-ZZ, fără fus orar
const SELECT_CURSA = `
  SELECT id, tir_id, plecare, destinatie,
         DATE_FORMAT(data_plecare, '%Y-%m-%d') AS data_plecare,
         DATE_FORMAT(data_sosire, '%Y-%m-%d') AS data_sosire,
         km, created_at
  FROM curse
`;

// GET /tiruri/:id/curse (cele mai noi primele)
router.get("/", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const [rows] = await pool.query(
    `${SELECT_CURSA} WHERE tir_id = ? ORDER BY data_plecare DESC, id DESC`,
    [tirId]
  );
  res.json(rows);
});

// POST /tiruri/:id/curse
router.post("/", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const { erori, date } = valideazaCursa(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const [result] = await pool.query(
    `INSERT INTO curse (tir_id, plecare, destinatie, data_plecare, data_sosire, km)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [tirId, date.plecare, date.destinatie, date.data_plecare, date.data_sosire, date.km]
  );
  const [rows] = await pool.query(`${SELECT_CURSA} WHERE id = ?`, [result.insertId]);
  res.status(201).json(rows[0]);
});

// DELETE /tiruri/:id/curse/:cursaId
router.delete("/:cursaId", async (req, res) => {
  const tirId = await tirPropriu(req, res);
  if (!tirId) return;
  const cursaId = parseId(req.params.cursaId);
  if (!cursaId) return res.status(400).json({ error: "Id invalid" });
  // AND tir_id = ?: o cursă a altui tir (deci poate a altui dispecer) nu se șterge
  const [result] = await pool.query("DELETE FROM curse WHERE id = ? AND tir_id = ?", [
    cursaId,
    tirId,
  ]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "Cursa nu există" });
  }
  res.status(204).end();
});

export default router;
