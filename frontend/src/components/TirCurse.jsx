// Istoricul curselor unui tir (tabela curse), pe fișa tirului: lista, totalul de
// kilometri, adăugarea și ștergerea unei curse. Datele vin prin api.js.
import { useEffect, useState } from "react";
import { createCursa, deleteCursa, fetchCurse } from "../api.js";
import { azi, formatZi } from "../format.js";
import styles from "./Registru.module.css";

// valorile unui formular gol; data de azi se calculează la fiecare golire
const gol = () => ({ plecare: "", destinatie: "", data_plecare: azi(), data_sosire: "", km: "" });

export default function TirCurse({ tirId }) {
  const [curse, setCurse] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState("");
  const [valori, setValori] = useState(gol);
  const [trimite, setTrimite] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchCurse(tirId)
      .then((data) => !ignore && setCurse(data))
      .catch((err) => !ignore && setEroare(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [tirId]);

  function schimba(e) {
    setValori((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function adauga(e) {
    e.preventDefault();
    if (!valori.plecare.trim() || !valori.destinatie.trim() || !valori.data_plecare) {
      return setEroare("Plecarea, destinația și data plecării sunt obligatorii.");
    }
    setEroare("");
    setTrimite(true);
    try {
      const noua = await createCursa(tirId, {
        plecare: valori.plecare.trim(),
        destinatie: valori.destinatie.trim(),
        data_plecare: valori.data_plecare,
        data_sosire: valori.data_sosire || null,
        km: valori.km === "" ? null : Number(valori.km),
      });
      // lista rămâne ordonată ca la server: cele mai noi plecări primele
      setCurse((prev) =>
        [noua, ...prev].toSorted((a, b) => b.data_plecare.localeCompare(a.data_plecare) || b.id - a.id)
      );
      setValori(gol());
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function sterge(cursa) {
    if (!window.confirm(`Ștergi cursa ${cursa.plecare} → ${cursa.destinatie}?`)) return;
    try {
      await deleteCursa(tirId, cursa.id);
      setCurse((prev) => prev.filter((c) => c.id !== cursa.id));
    } catch (err) {
      setEroare(err.message);
    }
  }

  const totalKm = curse.reduce((s, c) => s + (c.km ?? 0), 0);

  return (
    <section className={`surface ${styles.registru}`} aria-labelledby="curse-titlu" data-testid="curse">
      <div className={styles.head}>
        <h2 id="curse-titlu">Istoric curse</h2>
        <span className={styles.rezumat}>
          {curse.length} curse · {totalKm.toLocaleString("ro-RO")} km
        </span>
      </div>

      {loading ? (
        <p className="info">Se încarcă…</p>
      ) : curse.length === 0 ? (
        <p className={styles.gol}>Nicio cursă înregistrată.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.tabel}>
            <thead>
              <tr>
                <th>Traseu</th>
                <th>Perioadă</th>
                <th className={styles.num}>Km</th>
                <th><span className="visually-hidden">Acțiuni</span></th>
              </tr>
            </thead>
            <tbody>
              {curse.map((c) => (
                <tr key={c.id} data-testid="cursa">
                  <td>
                    {c.plecare} <span aria-hidden="true">→</span>
                    <span className="visually-hidden"> spre </span> {c.destinatie}
                  </td>
                  <td>
                    {formatZi(c.data_plecare)}
                    <span className={styles.mic}>
                      {c.data_sosire ? `sosit ${formatZi(c.data_sosire)}` : "în desfășurare"}
                    </span>
                  </td>
                  <td className={styles.num}>{c.km ? c.km.toLocaleString("ro-RO") : "—"}</td>
                  <td>
                    <div className={styles.actiuni}>
                      <button
                        type="button"
                        className={`${styles.btnMic} ${styles.sterge}`}
                        onClick={() => sterge(c)}
                        aria-label={`Șterge cursa ${c.plecare} spre ${c.destinatie}`}
                      >
                        Șterge
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form className={styles.form} onSubmit={adauga} noValidate aria-label="Adaugă cursă">
        <label>
          Plecare
          <input name="plecare" value={valori.plecare} onChange={schimba} maxLength={50} placeholder="București" />
        </label>
        <label>
          Destinație
          <input name="destinatie" value={valori.destinatie} onChange={schimba} maxLength={50} placeholder="Berlin" />
        </label>
        <label>
          Data plecării
          <input type="date" name="data_plecare" value={valori.data_plecare} onChange={schimba} />
        </label>
        <label>
          Data sosirii
          <input
            type="date"
            name="data_sosire"
            value={valori.data_sosire}
            min={valori.data_plecare || undefined}
            onChange={schimba}
          />
        </label>
        <label>
          Km
          <input type="number" name="km" value={valori.km} onChange={schimba} min={1} max={100000} step={1} />
        </label>
        <button type="submit" className={styles.adauga} disabled={trimite}>
          {trimite ? "Se salvează..." : "Adaugă cursa"}
        </button>
        {eroare && <p className={`error ${styles.lat}`} role="alert">{eroare}</p>}
      </form>
    </section>
  );
}
