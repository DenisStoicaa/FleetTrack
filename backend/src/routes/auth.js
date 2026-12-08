import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { genereazaSecret, otpauthUrl, verificaCod } from "../totp.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUME_MAX = 100; // ca VARCHAR(100) din users
const EMAIL_MAX = 255;
const PAROLA_MIN = 8;
const PAROLA_MAX = 72; // bcrypt folosește doar primii 72 de octeți
const BCRYPT_COST = 10;

// scop: "acces" deschide rutele protejate; "2fa" doar pasul cu codul din aplicație
function creeazaToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, scop: "acces" },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "2h" }
  );
}

// După parola corectă, la un cont cu 2FA: 5 minute pentru a introduce codul
function creeazaTokenTemporar(user) {
  return jwt.sign({ sub: user.id, scop: "2fa" }, process.env.JWT_SECRET, { expiresIn: "5m" });
}

// Hash-ul parolei și secretul 2FA nu pleacă niciodată către client
function userPublic(user) {
  return {
    id: user.id,
    nume: user.nume,
    email: user.email,
    doiFactori: Boolean(user.totp_activ),
  };
}

// Limită simplă împotriva ghicirii codului: după 5 coduri greșite, contul nu mai
// primește coduri 5 minute. Ține în memorie (se golește la repornirea serverului).
const INCERCARI_MAX = 5;
const BLOCARE_MS = 5 * 60 * 1000;
const incercari = new Map(); // userId -> { n, pana }

function blocat(userId) {
  const i = incercari.get(userId);
  if (!i) return false;
  if (i.pana && i.pana < Date.now()) {
    incercari.delete(userId);
    return false;
  }
  return i.n >= INCERCARI_MAX;
}

function codGresit(userId) {
  const i = incercari.get(userId) ?? { n: 0, pana: 0 };
  i.n += 1;
  if (i.n >= INCERCARI_MAX) i.pana = Date.now() + BLOCARE_MS;
  incercari.set(userId, i);
}

// Verifică un cod pentru contul dat și îl marchează folosit. true / false sau răspunde 429.
async function codValid(user, cod, res) {
  if (blocat(user.id)) {
    res.status(429).json({ error: "Prea multe coduri greșite. Încearcă din nou peste 5 minute." });
    return null;
  }
  const pas = user.totp_secret
    ? verificaCod(user.totp_secret, cod, { pasMinim: Number(user.totp_ultimul_pas ?? -1) + 1 })
    : null;
  if (pas === null) {
    codGresit(user.id);
    return false;
  }
  incercari.delete(user.id);
  await pool.query("UPDATE users SET totp_ultimul_pas = ? WHERE id = ?", [pas, user.id]);
  return true;
}

const SELECT_USER = `
  SELECT id, nume, email, parola_hash, totp_secret, totp_activ, totp_ultimul_pas
  FROM users
`;

async function getUser(id) {
  const [rows] = await pool.query(`${SELECT_USER} WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

// POST /auth/register
router.post("/register", async (req, res) => {
  const nume = String(req.body?.nume ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const parola = String(req.body?.parola ?? "");

  if (!nume) return res.status(400).json({ error: "Numele este obligatoriu" });
  if (nume.length > NUME_MAX) {
    return res.status(400).json({ error: `Numele are maximum ${NUME_MAX} de caractere` });
  }
  if (email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: "Email invalid" });
  }
  if (parola.length < PAROLA_MIN) {
    return res
      .status(400)
      .json({ error: `Parola trebuie să aibă minimum ${PAROLA_MIN} caractere` });
  }
  if (Buffer.byteLength(parola) > PAROLA_MAX) {
    return res.status(400).json({ error: `Parola are maximum ${PAROLA_MAX} de caractere` });
  }

  const parolaHash = await bcrypt.hash(parola, BCRYPT_COST);
  try {
    const [result] = await pool.query(
      "INSERT INTO users (nume, email, parola_hash) VALUES (?, ?, ?)",
      [nume, email, parolaHash]
    );
    const user = { id: result.insertId, nume, email };
    res.status(201).json({ token: creeazaToken(user), user: userPublic(user) });
  } catch (err) {
    // email UNIQUE: o coliziune, nu o eroare de server
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Există deja un cont cu acest email" });
    }
    throw err;
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const parola = String(req.body?.parola ?? "");

  const [rows] = await pool.query(`${SELECT_USER} WHERE email = ?`, [email]);
  const user = rows[0];

  // Același mesaj pentru email inexistent și pentru parolă greșită
  const ok = user ? await bcrypt.compare(parola, user.parola_hash) : false;
  if (!ok) {
    return res.status(401).json({ error: "Email sau parolă greșită" });
  }
  // Cont cu 2FA: parola singură nu ajunge; se cere și codul din aplicație
  if (user.totp_activ) {
    return res.json({ necesita2fa: true, tokenTemporar: creeazaTokenTemporar(user) });
  }
  res.json({ token: creeazaToken(user), user: userPublic(user) });
});

// POST /auth/login/2fa { tokenTemporar, cod }: al doilea pas al autentificării
router.post("/login/2fa", async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(String(req.body?.tokenTemporar ?? ""), process.env.JWT_SECRET);
  } catch {
    payload = null;
  }
  if (!payload || payload.scop !== "2fa") {
    return res.status(401).json({ error: "Sesiunea de autentificare a expirat. Reintrodu parola." });
  }
  const user = await getUser(payload.sub);
  if (!user || !user.totp_activ) {
    return res.status(401).json({ error: "Sesiunea de autentificare a expirat. Reintrodu parola." });
  }
  const ok = await codValid(user, req.body?.cod, res);
  if (ok === null) return; // 429 deja trimis
  if (!ok) return res.status(401).json({ error: "Cod invalid, expirat sau deja folosit" });
  res.json({ token: creeazaToken(user), user: userPublic(user) });
});

// GET /auth/me (verifică token-ul și întoarce utilizatorul curent)
router.get("/me", requireAuth, async (req, res) => {
  const user = await getUser(req.user.id);
  if (!user) {
    return res.status(401).json({ error: "Utilizatorul nu mai există" });
  }
  res.json(userPublic(user));
});

// ---------------------------------------------------------------------------
// 2FA cu Google Authenticator (TOTP), opțional, pentru contul autentificat
// ---------------------------------------------------------------------------

// POST /auth/2fa/setup: secret nou + codul QR de scanat. 2FA nu e activ încă:
// devine activ abia după ce utilizatorul confirmă un cod (deci a scanat corect).
router.post("/2fa/setup", requireAuth, async (req, res) => {
  const user = await getUser(req.user.id);
  if (!user) return res.status(401).json({ error: "Utilizatorul nu mai există" });
  if (user.totp_activ) {
    return res.status(409).json({ error: "Autentificarea în doi pași este deja activă" });
  }
  const secret = genereazaSecret();
  await pool.query(
    "UPDATE users SET totp_secret = ?, totp_ultimul_pas = NULL WHERE id = ?",
    [secret, user.id]
  );
  const url = otpauthUrl(secret, user.email);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 220 });
  res.json({ secret, otpauthUrl: url, qr });
});

// POST /auth/2fa/activare { cod }: primul cod corect pornește 2FA
router.post("/2fa/activare", requireAuth, async (req, res) => {
  const user = await getUser(req.user.id);
  if (!user) return res.status(401).json({ error: "Utilizatorul nu mai există" });
  if (user.totp_activ) {
    return res.status(409).json({ error: "Autentificarea în doi pași este deja activă" });
  }
  if (!user.totp_secret) {
    return res.status(400).json({ error: "Generează mai întâi codul QR" });
  }
  const ok = await codValid(user, req.body?.cod, res);
  if (ok === null) return;
  if (!ok) return res.status(400).json({ error: "Cod greșit. Verifică ora telefonului și încearcă din nou." });
  await pool.query("UPDATE users SET totp_activ = TRUE WHERE id = ?", [user.id]);
  res.json(userPublic({ ...user, totp_activ: true }));
});

// POST /auth/2fa/dezactivare { parola, cod }: cere și parola, și un cod valid,
// ca un token furat să nu ajungă pentru a opri protecția
router.post("/2fa/dezactivare", requireAuth, async (req, res) => {
  const user = await getUser(req.user.id);
  if (!user) return res.status(401).json({ error: "Utilizatorul nu mai există" });
  if (!user.totp_activ) {
    return res.status(409).json({ error: "Autentificarea în doi pași nu este activă" });
  }
  const parolaOk = await bcrypt.compare(String(req.body?.parola ?? ""), user.parola_hash);
  if (!parolaOk) return res.status(400).json({ error: "Parolă greșită" });
  const ok = await codValid(user, req.body?.cod, res);
  if (ok === null) return;
  if (!ok) return res.status(400).json({ error: "Cod invalid sau deja folosit. Așteaptă codul următor din aplicație." });
  await pool.query(
    "UPDATE users SET totp_secret = NULL, totp_activ = FALSE, totp_ultimul_pas = NULL WHERE id = ?",
    [user.id]
  );
  res.json(userPublic({ ...user, totp_activ: false }));
});

export default router;
