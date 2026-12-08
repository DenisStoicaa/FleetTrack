// Cont nou de dispecer: aceeași structură ca LoginPage, cu patru câmpuri și o validare
// mai completă. Erorile serverului (de exemplu emailul deja folosit, 409) apar în formular.
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import styles from "./AuthForm.module.css";

const NUME_MAX = 100;
const PAROLA_MIN = 8;

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [nume, setNume] = useState("");
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [confirmare, setConfirmare] = useState("");
  const [eroare, setEroare] = useState("");
  const [trimite, setTrimite] = useState(false);

  if (user) return <Navigate to="/" replace />;

  function valideaza() {
    if (!nume.trim()) return "Numele este obligatoriu.";
    if (nume.trim().length > NUME_MAX) return `Numele are maximum ${NUME_MAX} de caractere.`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Email invalid.";
    if (parola.length < PAROLA_MIN) {
      return `Parola trebuie să aibă minimum ${PAROLA_MIN} caractere.`;
    }
    if (parola !== confirmare) return "Parolele nu coincid.";
    return "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const mesaj = valideaza();
    if (mesaj) {
      setEroare(mesaj);
      return;
    }
    setEroare("");
    setTrimite(true);
    try {
      await register(nume.trim(), email, parola);
      navigate("/", { replace: true });
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  return (
    <section className={`panel ${styles.wrap}`}>
      <div className={styles.photo} aria-hidden="true">
        <img src="/photos/truck-curtainsider.jpg" alt="" />
        <p>Un cont nou pornește cu o flotă goală.</p>
      </div>

      <div className={styles.body}>
        <p className="eyebrow">Dispecerat</p>
        <h1 className={styles.title}>Cont nou</h1>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <label>
            Nume
            <input
              type="text"
              value={nume}
              onChange={(e) => setNume(e.target.value)}
              autoComplete="name"
              maxLength={NUME_MAX}
              data-testid="register-name"
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="nume@firma.ro"
              data-testid="register-email"
            />
          </label>
          <label>
            Parolă
            <input
              type="password"
              value={parola}
              onChange={(e) => setParola(e.target.value)}
              autoComplete="new-password"
              placeholder={`minimum ${PAROLA_MIN} caractere`}
              data-testid="register-password"
            />
          </label>
          <label>
            Confirmă parola
            <input
              type="password"
              value={confirmare}
              onChange={(e) => setConfirmare(e.target.value)}
              autoComplete="new-password"
              data-testid="register-confirm"
            />
          </label>

          {eroare && (
            <p className="error" role="alert" data-testid="register-error">
              {eroare}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={trimite} data-testid="register-submit">
            {trimite ? "Se creează..." : "Creează cont"}
          </button>
        </form>

        <p className={styles.alt}>
          Ai deja cont? <Link to="/login">Autentifică-te</Link>
        </p>
      </div>
    </section>
  );
}
