// Reviziile și reparațiile unui tir (tabela mentenanta), pe fișa tirului: lista,
// costul total, adăugarea și ștergerea unei lucrări. Datele vin prin api.js.
import { useEffect, useState } from "react";
import { createLucrare, deleteLucrare, fetchMentenanta } from "../api.js";
import { ETICHETE_MENTENANTA, TIPURI_MENTENANTA } from "../constants.js";
import { azi, formatLei, formatZi } from "../format.js";
import styles from "./Registru.module.css";

// valorile unui formular gol; data de azi se calculează la fiecare golire
const gol = () => ({ data: azi(), tip: "revizie", cost: "", observatii: "" });

export default function TirMentenanta({ tirId }) {
  const [lucrari, setLucrari] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState("");
  const [valori, setValori] = useState(gol);
  const [trimite, setTrimite] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchMentenanta(tirId)
      .then((data) => !ignore && setLucrari(data))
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
    const cost = valori.cost === "" ? 0 : Number(valori.cost);
    if (!valori.data) return setEroare("Data este obligatorie.");
    if (!Number.isFinite(cost) || cost < 0) return setEroare("Costul trebuie să fie un număr pozitiv.");
    setEroare("");
    setTrimite(true);
    try {
      const noua = await createLucrare(tirId, {
        data: valori.data,
        tip: valori.tip,
        cost,
        observatii: valori.observatii.trim() || null,
      });
      setLucrari((prev) => [noua, ...prev].toSorted((a, b) => b.data.localeCompare(a.data) || b.id - a.id));
      setValori(gol());
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function sterge(l) {
    if (!window.confirm(`Ștergi lucrarea „${ETICHETE_MENTENANTA[l.tip]}” din ${formatZi(l.data)}?`)) return;
    try {
      await deleteLucrare(tirId, l.id);
      setLucrari((prev) => prev.filter((x) => x.id !== l.id));
    } catch (err) {
      setEroare(err.message);
    }
  }

  const total = lucrari.reduce((s, l) => s + l.cost, 0);

  return (
    <section className={`surface ${styles.registru}`} aria-labelledby="mentenanta-titlu" data-testid="mentenanta">
      <div className={styles.head}>
        <h2 id="mentenanta-titlu">Mentenanță</h2>
        <span className={styles.rezumat}>
          {lucrari.length} lucrări · {formatLei(total)}
        </span>
      </div>

      {loading ? (
        <p className="info">Se încarcă…</p>
      ) : lucrari.length === 0 ? (
        <p className={styles.gol}>Nicio lucrare înregistrată.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.tabel}>
            <thead>
              <tr>
                <th>Lucrare</th>
                <th>Data</th>
                <th className={styles.num}>Cost</th>
                <th><span className="visually-hidden">Acțiuni</span></th>
              </tr>
            </thead>
            <tbody>
              {lucrari.map((l) => (
                <tr key={l.id} data-testid="lucrare">
                  <td>
                    {ETICHETE_MENTENANTA[l.tip] ?? l.tip}
                    {l.observatii && <span className={styles.mic}>{l.observatii}</span>}
                  </td>
                  <td>{formatZi(l.data)}</td>
                  <td className={styles.num}>{formatLei(l.cost)}</td>
                  <td>
                    <div className={styles.actiuni}>
                      <button
                        type="button"
                        className={`${styles.btnMic} ${styles.sterge}`}
                        onClick={() => sterge(l)}
                        aria-label={`Șterge lucrarea din ${formatZi(l.data)}`}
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

      <form className={styles.form} onSubmit={adauga} noValidate aria-label="Adaugă lucrare">
        <label>
          Data
          <input type="date" name="data" value={valori.data} onChange={schimba} />
        </label>
        <label>
          Tip
          <select name="tip" value={valori.tip} onChange={schimba}>
            {TIPURI_MENTENANTA.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <label>
          Cost (lei)
          <input type="number" name="cost" value={valori.cost} onChange={schimba} min={0} step={0.01} placeholder="0" />
        </label>
        <label className={styles.lat}>
          Observații
          <input name="observatii" value={valori.observatii} onChange={schimba} maxLength={255} placeholder="Ex: schimb ulei și filtre" />
        </label>
        <button type="submit" className={styles.adauga} disabled={trimite}>
          {trimite ? "Se salvează..." : "Adaugă lucrarea"}
        </button>
        {eroare && <p className={`error ${styles.lat}`} role="alert">{eroare}</p>}
      </form>
    </section>
  );
}
