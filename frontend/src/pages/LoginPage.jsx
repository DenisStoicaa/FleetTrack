// Autentificarea dispecerului: formular controlat (ca în Etapa 7), care validează,
// trimite datele prin login() din AuthContext și afișează eroarea primită de la server.
// Butoanele demo intră direct cu un cont de test. La un cont cu autentificarea în
// doi pași activă, al doilea pas cere codul din Google Authenticator.
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import styles from "./AuthForm.module.css";

// Conturile demo din database/schema.sql
const DEMO = [
  { id: "ana", nume: "Ana", email: "ana@fleettrack.local", flota: "3 tiruri" },
  { id: "bogdan", nume: "Bogdan", email: "bogdan@fleettrack.local", flota: "2 tiruri" },
];
const PAROLA_DEMO = "parola123";

export default function LoginPage() {
  const { user, login, verifica2fa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [eroare, setEroare] = useState("");
  const [trimite, setTrimite] = useState(null); // ce se trimite: "form", "ana", "bogdan", "cod"
  // pasul 2 (2FA): token-ul temporar primit după parola corectă și codul scris
  const [tokenTemporar, setTokenTemporar] = useState(null);
  const [cod, setCod] = useState("");

  // Pagina pe care utilizatorul a încercat să o deschidă înainte de redirecționare
  const destinatie = location.state?.from?.pathname || "/";

  // deja autentificat: nu are ce căuta aici
  if (user) return <Navigate to={destinatie} replace />;

  // folosit și de formular, și de butoanele demo
  async function intra(adresa, parolaData, sursa) {
    setEroare("");
    setTrimite(sursa);
    try {
      const rez = await login(adresa, parolaData);
      if (rez.necesita2fa) {
        setTokenTemporar(rez.tokenTemporar);
        setCod("");
      } else {
        navigate(destinatie, { replace: true });
      }
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(null);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !parola) {
      setEroare("Completează email-ul și parola.");
      return;
    }
    intra(email, parola, "form");
  }

  async function handleCod(e) {
    e.preventDefault();
    const curat = cod.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(curat)) {
      setEroare("Codul are 6 cifre.");
      return;
    }
    setEroare("");
    setTrimite("cod");
    try {
      await verifica2fa(tokenTemporar, curat);
      navigate(destinatie, { replace: true });
    } catch (err) {
      setEroare(err.message);
      setCod("");
    } finally {
      setTrimite(null);
    }
  }

  function inapoi() {
    setTokenTemporar(null);
    setCod("");
    setParola("");
    setEroare("");
  }

  return (
    <section className={`panel ${styles.wrap}`}>
      <div className={styles.photo} aria-hidden="true">
        <img src="/photos/hero-highway-dusk.jpg" alt="" />
        <p>Fiecare dispecer își vede doar flota lui.</p>
      </div>

      <div className={styles.body}>
        {tokenTemporar ? (
          <>
            <p className="eyebrow">Pasul 2 din 2</p>
            <h1 className={styles.title}>Cod de verificare</h1>
            <p className={styles.lead}>
              Deschide Google Authenticator și scrie codul de 6 cifre afișat pentru FleetTrack.
            </p>
            <form className={styles.form} onSubmit={handleCod} noValidate>
              <label>
                Cod
                <input
                  className={styles.cod}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={cod}
                  onChange={(e) => setCod(e.target.value.replace(/[^\d ]/g, ""))}
                  placeholder="123 456"
                  autoFocus
                  data-testid="login-2fa-code"
                />
              </label>
              {eroare && (
                <p className="error" role="alert" data-testid="login-error">
                  {eroare}
                </p>
              )}
              <button type="submit" className="btn-primary" disabled={trimite !== null} data-testid="login-2fa-submit">
                {trimite === "cod" ? "Se verifică..." : "Verifică și intră"}
              </button>
              <button type="button" className={styles.secundar} onClick={inapoi}>
                Înapoi la parolă
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="eyebrow">Dispecerat</p>
            <h1 className={styles.title}>Autentificare</h1>

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="nume@firma.ro"
                  data-testid="login-email"
                />
              </label>
              <label>
                Parolă
                <input
                  type="password"
                  value={parola}
                  onChange={(e) => setParola(e.target.value)}
                  autoComplete="current-password"
                  data-testid="login-password"
                />
              </label>

              {eroare && (
                <p className="error" role="alert" data-testid="login-error">
                  {eroare}
                </p>
              )}

              <button type="submit" className="btn-primary" disabled={trimite !== null} data-testid="login-submit">
                {trimite === "form" ? "Se verifică..." : "Intră în cont"}
              </button>
            </form>

            {/* conturile de test: un clic, fără date de scris */}
            <div className={styles.demoBox}>
              <p className={styles.demoTitle}>
                <span>sau intră cu un cont demo</span>
              </p>
              <div className={styles.demoButtons}>
                {DEMO.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={styles.demoBtn}
                    disabled={trimite !== null}
                    onClick={() => intra(d.email, PAROLA_DEMO, d.id)}
                    data-testid={`login-demo-${d.id}`}
                  >
                    <span className={styles.demoAvatar} aria-hidden="true">{d.nume[0]}</span>
                    <span className={styles.demoText}>
                      <strong>{trimite === d.id ? "Se intră..." : d.nume}</strong>
                      <small>{d.flota}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className={styles.alt}>
              Nu ai cont? <Link to="/register">Creează unul</Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
