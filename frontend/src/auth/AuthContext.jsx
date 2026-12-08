// Utilizatorul curent (dispecerul autentificat), disponibil oricărei componente prin
// useAuth(), fără a fi transmis prin props de la un nivel la altul.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // cât timp se verifică un token salvat, rutele private așteaptă (nu trimit la /login)
  const [verificare, setVerificare] = useState(() => Boolean(api.getToken()));

  const logout = useCallback(() => {
    api.setToken(null);
    setUser(null);
  }, []);

  // La pornire: dacă există token salvat, se verifică dacă mai este valid
  useEffect(() => {
    api.setUnauthorizedHandler(logout);
    if (!api.getToken()) return;
    api
      .fetchMe()
      .then(setUser)
      .catch(logout) // token expirat: ieșire din cont, fără ecran de eroare
      .finally(() => setVerificare(false));
  }, [logout]);

  // Primul pas: email și parolă. La un cont cu 2FA serverul nu dă încă token-ul,
  // ci un token temporar, iar pagina cere codul din Google Authenticator.
  async function login(email, parola) {
    const rez = await api.login(email, parola);
    if (rez.necesita2fa) return { necesita2fa: true, tokenTemporar: rez.tokenTemporar };
    api.setToken(rez.token);
    setUser(rez.user);
    return { necesita2fa: false };
  }

  // Al doilea pas: codul de 6 cifre
  async function verifica2fa(tokenTemporar, cod) {
    const { token, user } = await api.login2fa(tokenTemporar, cod);
    api.setToken(token);
    setUser(user);
  }

  async function register(nume, email, parola) {
    const { token, user } = await api.register(nume, email, parola);
    api.setToken(token);
    setUser(user);
  }

  return (
    // setUser: pagina contului actualizează starea 2FA fără o nouă autentificare
    <AuthContext.Provider value={{ user, verificare, login, verifica2fa, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook-ul stă lângă context; regula de lint de mai jos privește doar Fast Refresh
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth trebuie folosit în interiorul <AuthProvider>");
  return ctx;
}
