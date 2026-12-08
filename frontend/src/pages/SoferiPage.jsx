// Șoferii dispecerului (tabela soferi): lista, cu numărul de tiruri al fiecăruia,
// adăugarea, modificarea pe rând și ștergerea. Un șofer cu tiruri alocate nu se poate
// șterge (cheia străină din tiruri este RESTRICT, serverul răspunde 409).
import { useEffect, useState } from "react";
import { createSofer, deleteSofer, fetchSoferi, updateSofer } from "../api.js";
import { PERMISE } from "../constants.js";
import { initiale } from "../format.js";
import registru from "../components/Registru.module.css";
import styles from "./SoferiPage.module.css";

const GOL = { nume: "", telefon: "", permis: "CE" };
const NUME_PERSOANA = /^[\p{L}][\p{L} .'-]*$/u;

// aceleași reguli ca pe server (validation.js)
function valideaza(v) {
  const nume = v.nume.trim();
  if (!nume) return "Numele este obligatoriu.";
  if (nume.length > 50) return "Numele are maximum 50 de caractere.";
  if (!NUME_PERSOANA.test(nume)) return "Numele poate conține doar litere, spații și cratimă.";
  if (v.telefon.trim() && !/^[0-9+() -]{6,20}$/.test(v.telefon.trim())) return "Telefonul nu are un format valid.";
  return "";
}

function dateDin(v) {
  return { nume: v.nume.trim(), telefon: v.telefon.trim() || null, permis: v.permis };
}

export default function SoferiPage() {
  const [soferi, setSoferi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eroare, setEroare] = useState("");
  const [nou, setNou] = useState(GOL);
  const [trimite, setTrimite] = useState(false);
  // rândul în editare: id-ul și valorile din câmpuri
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState(GOL);

  useEffect(() => {
    let ignore = false;
    fetchSoferi()
      .then((data) => !ignore && setSoferi(data))
      .catch((err) => !ignore && setEroare(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, []);

  const sorteaza = (lista) => lista.toSorted((a, b) => a.nume.localeCompare(b.nume, "ro"));

  async function adauga(e) {
    e.preventDefault();
    const mesaj = valideaza(nou);
    if (mesaj) return setEroare(mesaj);
    setEroare("");
    setTrimite(true);
    try {
      const creat = await createSofer(dateDin(nou));
      setSoferi((prev) => sorteaza([...prev, creat]));
      setNou(GOL);
    } catch (err) {
      setEroare(err.message.startsWith("Există deja") ? "Există deja un șofer cu acest nume." : err.message);
    } finally {
      setTrimite(false);
    }
  }

  function incepeEditarea(s) {
    setEditId(s.id);
    setEdit({ nume: s.nume, telefon: s.telefon ?? "", permis: s.permis });
    setEroare("");
  }

  async function salveaza(id) {
    const mesaj = valideaza(edit);
    if (mesaj) return setEroare(mesaj);
    try {
      const actualizat = await updateSofer(id, dateDin(edit));
      setSoferi((prev) => sorteaza(prev.map((s) => (s.id === id ? actualizat : s))));
      setEditId(null);
      setEroare("");
    } catch (err) {
      setEroare(err.message.startsWith("Există deja") ? "Există deja un șofer cu acest nume." : err.message);
    }
  }

  async function sterge(s) {
    if (!window.confirm(`Ștergi șoferul „${s.nume}”?`)) return;
    try {
      await deleteSofer(s.id);
      setSoferi((prev) => prev.filter((x) => x.id !== s.id));
      setEroare("");
    } catch (err) {
      setEroare(
        err.message.startsWith("Nu se poate șterge")
          ? s.nr_tiruri === 1
            ? `${s.nume} conduce un tir: alocă-l altui șofer înainte de ștergere.`
            : `${s.nume} conduce ${s.nr_tiruri} tiruri: alocă-le altui șofer înainte de ștergere.`
          : err.message
      );
    }
  }

  const fara = soferi.filter((s) => s.nr_tiruri === 0).length;

  return (
    <div className={styles.page}>
      <header>
        <p className="eyebrow">Dispecerat flotă</p>
        <h1 className={styles.title}>Șoferi</h1>
        <p className={styles.lead}>
          Șoferii tăi, cu telefonul și categoria de permis. Un șofer scris pentru prima dată
          în formularul unui tir apare automat aici.
        </p>
      </header>

      <section className={`surface ${registru.registru}`} aria-labelledby="soferi-titlu" data-testid="soferi">
        <div className={registru.head}>
          <h2 id="soferi-titlu">Lista șoferilor</h2>
          <span className={registru.rezumat}>
            {soferi.length} șoferi · {fara} fără tir
          </span>
        </div>

        <form className={registru.form} onSubmit={adauga} noValidate aria-label="Adaugă șofer">
          <label>
            Nume
            <input
              value={nou.nume}
              onChange={(e) => setNou({ ...nou, nume: e.target.value })}
              maxLength={50}
              placeholder="Ex: Ana Marinescu"
              data-testid="sofer-nume"
            />
          </label>
          <label>
            Telefon
            <input
              type="tel"
              value={nou.telefon}
              onChange={(e) => setNou({ ...nou, telefon: e.target.value })}
              maxLength={20}
              placeholder="07xx xxx xxx"
              data-testid="sofer-telefon"
            />
          </label>
          <label>
            Permis
            <select value={nou.permis} onChange={(e) => setNou({ ...nou, permis: e.target.value })} data-testid="sofer-permis">
              {PERMISE.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={registru.adauga} disabled={trimite} data-testid="sofer-submit">
            {trimite ? "Se salvează..." : "Adaugă șofer"}
          </button>
        </form>

        {eroare && <p className="error" role="alert" data-testid="error">{eroare}</p>}

        {loading ? (
          <p className="info" data-testid="loading">Se încarcă…</p>
        ) : soferi.length === 0 ? (
          <p className={registru.gol}>Nu ai încă niciun șofer.</p>
        ) : (
          <div className={registru.scroll}>
            <table className={registru.tabel}>
              <thead>
                <tr>
                  <th>Nume</th>
                  <th>Telefon</th>
                  <th>Permis</th>
                  <th className={registru.num}>Tiruri</th>
                  <th><span className="visually-hidden">Acțiuni</span></th>
                </tr>
              </thead>
              <tbody>
                {soferi.map((s) =>
                  editId === s.id ? (
                    <tr key={s.id} data-testid="sofer">
                      <td>
                        <input
                          value={edit.nume}
                          onChange={(e) => setEdit({ ...edit, nume: e.target.value })}
                          maxLength={50}
                          aria-label="Nume"
                        />
                      </td>
                      <td>
                        <input
                          type="tel"
                          value={edit.telefon}
                          onChange={(e) => setEdit({ ...edit, telefon: e.target.value })}
                          maxLength={20}
                          aria-label="Telefon"
                        />
                      </td>
                      <td>
                        <select value={edit.permis} onChange={(e) => setEdit({ ...edit, permis: e.target.value })} aria-label="Permis">
                          {PERMISE.map((p) => (
                            <option key={p.value} value={p.value}>{p.value}</option>
                          ))}
                        </select>
                      </td>
                      <td className={registru.num}>{s.nr_tiruri}</td>
                      <td>
                        <div className={registru.actiuni}>
                          <button type="button" className={registru.btnMic} onClick={() => salveaza(s.id)}>
                            Salvează
                          </button>
                          <button type="button" className={registru.btnMic} onClick={() => setEditId(null)}>
                            Renunță
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={s.id} data-testid="sofer">
                      <td>
                        <span className={styles.persoana}>
                          <span className="avatar" aria-hidden="true">{initiale(s.nume)}</span>
                          {s.nume}
                        </span>
                      </td>
                      <td className={s.telefon ? undefined : registru.muted}>{s.telefon ?? "—"}</td>
                      <td>
                        <span className="tag">{s.permis}</span>
                      </td>
                      <td className={registru.num}>{s.nr_tiruri}</td>
                      <td>
                        <div className={registru.actiuni}>
                          <button type="button" className={registru.btnMic} onClick={() => incepeEditarea(s)}>
                            Editează
                          </button>
                          <button
                            type="button"
                            className={`${registru.btnMic} ${registru.sterge}`}
                            onClick={() => sterge(s)}
                            aria-label={`Șterge șoferul ${s.nume}`}
                          >
                            Șterge
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
