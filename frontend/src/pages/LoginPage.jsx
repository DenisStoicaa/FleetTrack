// Autentificarea dispecerului: formular controlat (ca în Etapa 7), care validează,
// trimite datele prin login() din AuthContext și afișează eroarea primită de la server.
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import styles from "./AuthForm.module.css";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [eroare, setEroare] = useState("");
  const [trimite, setTrimite] = useState(false);

  // Pagina pe care utilizatorul a încercat să o deschidă înainte de redirecționare
  const destinatie = location.state?.from?.pathname || "/";

  // deja autentificat: nu are ce căuta aici
  if (user) return <Navigate to={destinatie} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !parola) {
      setEroare("Completează email-ul și parola.");
      return;
    }
    setEroare("");
    setTrimite(true);
    try {
      await login(email, parola);
      navigate(destinatie, { replace: true });
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  return (
    <section className={`panel ${styles.wrap}`}>
      <div className={styles.photo} aria-hidden="true">
        <img src="/photos/hero-highway-dusk.jpg" alt="" />
        <p>Fiecare dispecer își vede doar flota lui.</p>
      </div>

      <div className={styles.body}>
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

          <button type="submit" className="btn-primary" disabled={trimite} data-testid="login-submit">
            {trimite ? "Se verifică..." : "Intră în cont"}
          </button>
        </form>

        <p className={styles.alt}>
          Nu ai cont? <Link to="/register">Creează unul</Link>
        </p>
        <p className={styles.demo}>
          Cont demo: <code>ana@fleettrack.local</code> / <code>parola123</code>
        </p>
      </div>
    </section>
  );
}
