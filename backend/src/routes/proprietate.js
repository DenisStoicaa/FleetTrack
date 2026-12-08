import { pool } from "../db.js";
import { parseId } from "../validation.js";

// Pentru rutele de sub /tiruri/:id (curse, mentenanță): verifică id-ul din adresă și că
// tirul aparține dispecerului din token. Întoarce id-ul tirului sau răspunde 400 / 404.
// Un tir al altui dispecer primește 404, ca și unul inexistent.
export async function tirPropriu(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  const [rows] = await pool.query("SELECT id FROM tiruri WHERE id = ? AND user_id = ?", [
    id,
    req.user.id,
  ]);
  if (rows.length === 0) {
    res.status(404).json({ error: "Tirul nu există" });
    return null;
  }
  return id;
}
