// Contul dispecerului: datele lui și autentificarea în doi pași (2FA) cu Google
// Authenticator. Activarea are doi pași: serverul dă un cod QR, iar 2FA pornește abia
// după ce primul cod din aplicație este corect (deci telefonul a scanat bine).
import { useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { activeaza2fa, dezactiveaza2fa, setup2fa } from "../api.js";
import { initiale } from "../format.js";
import styles from "./ContPage.module.css";

// "ABCDEFGH..." -> "ABCD EFGH ...", mai ușor de copiat de mână
function grupe(secret) {
  return secret.match(/.{1,4}/g).join(" ");
}

export default function ContPage() {
  const { user, setUser } = useAuth();
  const [setup, setSetup] = useState(null); // { qr, secret } în timpul activării
  const [cod, setCod] = useState("");
  const [parola, setParola] = useState("");
  const [eroare, setEroare] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [trimite, setTrimite] = useState(false);

  async function porneste() {
    setEroare("");
    setMesaj("");
    setTrimite(true);
    try {
      setSetup(await setup2fa());
      setCod("");
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function confirma(e) {
    e.preventDefault();
    const curat = cod.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(curat)) return setEroare("Codul are 6 cifre.");
    setEroare("");
    setTrimite(true);
    try {
      setUser(await activeaza2fa(curat));
      setSetup(null);
      setCod("");
      setMesaj("Autentificarea în doi pași este activă. De acum, la intrare se cere și codul.");
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function opreste(e) {
    e.preventDefault();
    const curat = cod.replace(/\s+/g, "");
    if (!parola || !/^\d{6}$/.test(curat)) return setEroare("Scrie parola și codul de 6 cifre.");
    setEroare("");
    setTrimite(true);
    try {
      setUser(await dezactiveaza2fa(parola, curat));
      setParola("");
      setCod("");
      setMesaj("Autentificarea în doi pași a fost dezactivată.");
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  function renunta() {
    setSetup(null);
    setCod("");
    setEroare("");
  }

  const campCod = (
    <label>
      Cod din aplicație
      <input
        className={styles.cod}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={cod}
        onChange={(e) => setCod(e.target.value.replace(/[^\d ]/g, ""))}
        placeholder="123 456"
        data-testid="tfa-code"
      />
    </label>
  );

  return (
    <div className={styles.page}>
      <header>
        <p className="eyebrow">Setări</p>
        <h1 className={styles.title}>Contul meu</h1>
      </header>

      <section className={`surface ${styles.profil}`}>
        <span className={styles.avatar} aria-hidden="true">{initiale(user.nume)}</span>
        <div>
          <p className={styles.nume}>{user.nume}</p>
          <p className={styles.email}>{user.email}</p>
        </div>
      </section>

      <section className={`surface ${styles.card}`} aria-labelledby="tfa-titlu" data-testid="tfa">
        <div className={styles.cardHead}>
          <div>
            <h2 id="tfa-titlu">Autentificare în doi pași</h2>
            <p className="panel-hint">
              Pe lângă parolă, la intrare se cere un cod de 6 cifre din Google Authenticator
              (sau altă aplicație TOTP), care se schimbă la 30 de secunde.
            </p>
          </div>
          <span className={user.doiFactori ? `${styles.stare} ${styles.activ}` : styles.stare} data-testid="tfa-status">
            {user.doiFactori ? "Activă" : "Inactivă"}
          </span>
        </div>

        {mesaj && <p className={styles.ok} role="status">{mesaj}</p>}

        {user.doiFactori ? (
          // dezactivarea cere și parola, și un cod: un token furat nu ajunge
          <form className={styles.form} onSubmit={opreste} noValidate>
            <label>
              Parola contului
              <input
                type="password"
                value={parola}
                onChange={(e) => setParola(e.target.value)}
                autoComplete="current-password"
                data-testid="tfa-password"
              />
            </label>
            {campCod}
            {eroare && <p className="error" role="alert">{eroare}</p>}
            <button type="submit" className={styles.pericol} disabled={trimite} data-testid="tfa-disable">
              {trimite ? "Se verifică..." : "Dezactivează"}
            </button>
          </form>
        ) : setup ? (
          <div className={styles.setup}>
            <ol className={styles.pasi}>
              <li>Instalează Google Authenticator pe telefon.</li>
              <li>Apasă „+” și scanează codul QR de mai jos.</li>
              <li>Scrie codul de 6 cifre afișat pentru FleetTrack.</li>
            </ol>
            <div className={styles.qrRand}>
              <img className={styles.qr} src={setup.qr} alt="Cod QR pentru Google Authenticator" data-testid="tfa-qr" />
              <div className={styles.manual}>
                <p>Nu poți scana? Introdu cheia manual (bazată pe timp):</p>
                <code data-testid="tfa-secret">{grupe(setup.secret)}</code>
              </div>
            </div>
            <form className={styles.form} onSubmit={confirma} noValidate>
              {campCod}
              {eroare && <p className="error" role="alert">{eroare}</p>}
              <div className={styles.butoane}>
                <button type="submit" className="btn-primary" disabled={trimite} data-testid="tfa-confirm">
                  {trimite ? "Se verifică..." : "Activează"}
                </button>
                <button type="button" className={styles.secundar} onClick={renunta}>
                  Renunță
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            {eroare && <p className="error" role="alert">{eroare}</p>}
            <button type="button" className="btn-primary" onClick={porneste} disabled={trimite} data-testid="tfa-enable">
              {trimite ? "Se pregătește..." : "Configurează Google Authenticator"}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
