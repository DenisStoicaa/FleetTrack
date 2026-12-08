// Toate cererile HTTP stau aici; componentele nu apelează fetch direct.
// Adresa serverului vine din variabila de mediu VITE_API_URL (vezi .env.example).
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

// Token-ul JWT primit la autentificare stă în localStorage, ca sesiunea să rămână
// după reîncărcarea paginii. Compromis: orice script care ajunge să ruleze în pagină
// îl poate citi; aplicațiile reale preferă cookie-uri httpOnly.
const TOKEN_KEY = "fleettrack_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* fără localStorage, sesiunea ține până la reîncărcare */
  }
}

// AuthProvider înregistrează aici o funcție de ieșire din cont, pentru 401
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// Funcție comună: trimite JSON (și token-ul, dacă există) și aruncă eroare dacă
// răspunsul nu este 2xx. fetch nu aruncă la 404 / 500, doar când serverul nu răspunde deloc.
async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!res.ok) {
    // API-ul propriu (backend/) răspunde cu { error: "..." }
    const body = await res.json().catch(() => ({}));
    // token expirat sau invalid pe o rută protejată: ieșire din cont
    if (res.status === 401 && token && !path.startsWith("/auth/")) {
      onUnauthorized();
    }
    throw new Error(body.error || `Eroare server: ${res.status}`);
  }
  // 204 No Content nu are corp, iar res.json() ar arunca eroare
  return res.status === 204 ? null : res.json();
}

// POST /auth/login: { token, user }
export function login(email, parola) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, parola }),
  });
}

// POST /auth/register: contul nou, deja autentificat ({ token, user })
export function register(nume, email, parola) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ nume, email, parola }),
  });
}

// GET /auth/me: utilizatorul din token-ul salvat (verifică dacă mai e valid)
export function fetchMe() {
  return request("/auth/me");
}

// GET /tiruri: lista întreagă a flotei
export function fetchTiruri() {
  return request("/tiruri");
}

// GET /tiruri/:id: un singur tir (pagina de detaliu); 404 dacă id-ul nu există
export function fetchTir(id) {
  return request(`/tiruri/${id}`);
}

// POST /tiruri: tirul nou, fără id (id-ul îl dă serverul)
export function createTir(tir) {
  return request("/tiruri", { method: "POST", body: JSON.stringify(tir) });
}

// PATCH /tiruri/:id: doar câmpurile schimbate
export function updateTir(id, changes) {
  return request(`/tiruri/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

// DELETE /tiruri/:id
export function deleteTir(id) {
  return request(`/tiruri/${id}`, { method: "DELETE" });
}

// GET /categorii: tipurile de rută (Domestic, EU, Non-EU) din tabela categorii
export function fetchCategorii() {
  return request("/categorii");
}
