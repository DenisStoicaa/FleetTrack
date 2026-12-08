// Formularul unui tir, folosit și la adăugare (pagina flotei), și la editare (pagina
// de detaliu). Formular controlat: state-ul React este sursa de adevăr pentru fiecare
// câmp. Nu apelează fetch: validează, transmite datele prin onSubmit și afișează
// eroarea, dacă apare. Deasupra câmpurilor, o previzualizare arată tirul așa cum
// va apărea în flotă, pe măsură ce se scrie.
import { useState } from "react";
import { ETICHETE_CATEGORIE, ETICHETE_REMORCA, FOTO_REMORCA, REMORCI } from "../constants.js";
import { numarSiModel } from "../format.js";
import styles from "./TirForm.module.css";

const NUME_MAX = 100;
const TEXT_MAX = 50;
// numele șoferului: doar litere (cu diacritice), spații, cratimă, punct, apostrof
const NUME_PERSOANA = /^[\p{L}][\p{L} .'-]*$/u;

const GOL = {
  name: "",
  trailerType: "refrigerated",
  categorie_id: null,
  driver: "",
  destination: "",
  arrived: false,
};

// din tirul primit (care are și id, category, created_at) se păstrează doar câmpurile formularului
function valoriDin(tir) {
  return {
    name: tir.name ?? GOL.name,
    trailerType: tir.trailerType ?? GOL.trailerType,
    categorie_id: tir.categorie_id ?? GOL.categorie_id,
    driver: tir.driver ?? GOL.driver,
    destination: tir.destination ?? GOL.destination,
    arrived: tir.arrived ?? GOL.arrived,
  };
}

export default function TirForm({
  categorii = [],
  soferi = [], // șoferii existenți, propuși la scrierea numelui
  initial = GOL,
  onSubmit,
  submitLabel = "Adaugă tirul",
  resetDupaSalvare = true,
  arataStatus = false,
}) {
  const [valori, setValori] = useState(() => valoriDin(initial));
  const [eroare, setEroare] = useState("");
  const [campGresit, setCampGresit] = useState(null); // câmpul marcat cu aria-invalid
  const [trimite, setTrimite] = useState(false);
  const editare = initial !== GOL;

  // Un singur onChange pentru câmpurile text și pentru remorcă, după atributul name
  function handleChange(e) {
    const { name, value } = e.target;
    schimba(name, value);
  }

  function schimba(name, value) {
    setValori((prev) => ({ ...prev, [name]: value }));
    // câmpul corectat nu mai e marcat greșit
    if (name === campGresit) {
      setCampGresit(null);
      setEroare("");
    }
  }

  // Întoarce [câmp, mesaj] pentru prima problemă găsită sau null dacă totul e valid
  function valideaza() {
    const name = valori.name.trim();
    const driver = valori.driver.trim();
    const destination = valori.destination.trim();
    if (name === "") return ["name", "Numărul și modelul tirului sunt obligatorii."];
    if (name.length > NUME_MAX) return ["name", `Numele are maximum ${NUME_MAX} de caractere.`];
    if (driver === "") return ["driver", "Numele șoferului este obligatoriu."];
    if (driver.length > TEXT_MAX) return ["driver", `Numele șoferului are maximum ${TEXT_MAX} de caractere.`];
    if (!NUME_PERSOANA.test(driver)) return ["driver", "Numele șoferului poate conține doar litere, spații și cratimă."];
    if (destination === "") return ["destination", "Destinația este obligatorie."];
    if (destination.length > TEXT_MAX) return ["destination", `Destinația are maximum ${TEXT_MAX} de caractere.`];
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault(); // oprește reîncărcarea paginii
    const problema = valideaza();
    if (problema) {
      setCampGresit(problema[0]);
      setEroare(problema[1]);
      return; // nu se trimite nimic la server
    }
    setEroare("");
    setCampGresit(null);
    setTrimite(true);
    try {
      await onSubmit({
        name: valori.name.trim(),
        arrived: valori.arrived,
        trailerType: valori.trailerType,
        categorie_id: valori.categorie_id,
        driver: valori.driver.trim(),
        destination: valori.destination.trim(),
      });
      if (resetDupaSalvare) setValori(GOL); // golirea doar după o salvare reușită
    } catch (err) {
      setEroare(`Nu am putut salva tirul: ${err.message}`);
    } finally {
      setTrimite(false);
    }
  }

  const [numarPrev, modelPrev] = numarSiModel(valori.name.trim());

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate data-testid="form">
      {/* previzualizarea: doar pentru ochi, cititoarele de ecran citesc câmpurile */}
      <div className={styles.preview} aria-hidden="true">
        <img key={valori.trailerType} src={FOTO_REMORCA[valori.trailerType]} alt="" />
        <div className={styles.previewText}>
          <strong>{modelPrev || "Model camion"}</strong>
          <span>
            <span className={styles.previewPlate}>{numarPrev || "B 000 FLT"}</span>
            {" · "}
            {ETICHETE_REMORCA[valori.trailerType]}
          </span>
        </div>
      </div>

      <label>
        <span className={styles.labelRow}>
          Număr și model
          <span className={styles.count} aria-hidden="true">{valori.name.length}/{NUME_MAX}</span>
        </span>
        <input
          type="text"
          name="name"
          value={valori.name}
          onChange={handleChange}
          placeholder="Ex: IS 606 FLT · Iveco S-Way"
          maxLength={NUME_MAX}
          aria-invalid={campGresit === "name"}
          data-testid="form-title"
        />
      </label>

      <div className={styles.row}>
        <label>
          Remorcă
          <select
            name="trailerType"
            value={valori.trailerType}
            onChange={handleChange}
            data-testid="form-trailerType"
          >
            {REMORCI.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rută
          {/* valorile din select sunt text; se convertesc înapoi în număr sau null */}
          <select
            name="categorie_id"
            value={valori.categorie_id ?? ""}
            onChange={(e) =>
              schimba("categorie_id", e.target.value === "" ? null : Number(e.target.value))
            }
            data-testid="form-categorie_id"
          >
            <option value="">Fără rută</option>
            {categorii.map((c) => (
              <option key={c.id} value={c.id}>
                {ETICHETE_CATEGORIE[c.nume] ?? c.nume}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label>
        Șofer
        <input
          type="text"
          name="driver"
          value={valori.driver}
          onChange={handleChange}
          placeholder="Ex: Ana Marinescu"
          maxLength={TEXT_MAX}
          aria-invalid={campGresit === "driver"}
          list="soferi-existenti"
          autoComplete="off"
          data-testid="form-driver"
        />
        {/* sugestii din tabela soferi; un nume nou creează un șofer nou */}
        <datalist id="soferi-existenti">
          {soferi.map((s) => (
            <option key={s.id} value={s.nume} />
          ))}
        </datalist>
      </label>

      <label>
        Destinație
        <input
          type="text"
          name="destination"
          value={valori.destination}
          onChange={handleChange}
          placeholder="Ex: Budapesta"
          maxLength={TEXT_MAX}
          aria-invalid={campGresit === "destination"}
          data-testid="form-destination"
        />
      </label>

      {/* starea cursei se schimbă din formular doar la editare */}
      {arataStatus && (
        <label className={`switch ${styles.checkbox}`}>
          <input
            type="checkbox"
            name="arrived"
            checked={valori.arrived}
            onChange={(e) => schimba("arrived", e.target.checked)}
            data-testid="form-arrived"
          />
          <span>Sosit la destinație</span>
        </label>
      )}

      {eroare && (
        <p className="error" role="alert" data-testid="form-error">
          {eroare}
        </p>
      )}

      <button type="submit" className="btn-primary" disabled={trimite} data-testid="form-submit">
        {trimite ? (
          <>
            <span className={styles.spinner} aria-hidden="true"></span>
            Se salvează...
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={editare ? "M5 12l5 5L20 7" : "M12 5v14M5 12h14"} />
            </svg>
            {submitLabel}
          </>
        )}
      </button>
    </form>
  );
}
