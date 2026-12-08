// Coduri TOTP (RFC 6238), compatibile cu Google Authenticator: din secretul comun
// și ora curentă se calculează un cod de 6 cifre care se schimbă la 30 de secunde.
// Serverul și telefonul calculează același cod fără să comunice între ele.
import crypto from "node:crypto";

const ALFABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; // base32 (RFC 4648)
const PERIOADA = 30; // secunde
const CIFRE = 6;
const TOLERANTA = 1; // se acceptă și codul de dinainte / de după (ceasuri decalate)

export function base32Encode(buf) {
  let biti = 0;
  let valoare = 0;
  let out = "";
  for (const octet of buf) {
    valoare = (valoare << 8) | octet;
    biti += 8;
    while (biti >= 5) {
      out += ALFABET[(valoare >>> (biti - 5)) & 31];
      biti -= 5;
    }
  }
  if (biti > 0) out += ALFABET[(valoare << (5 - biti)) & 31];
  return out;
}

export function base32Decode(text) {
  const curat = text.replace(/=+$/, "").replace(/\s+/g, "").toUpperCase();
  let biti = 0;
  let valoare = 0;
  const out = [];
  for (const c of curat) {
    const i = ALFABET.indexOf(c);
    if (i === -1) throw new Error("Secret base32 invalid");
    valoare = (valoare << 5) | i;
    biti += 5;
    if (biti >= 8) {
      out.push((valoare >>> (biti - 8)) & 255);
      biti -= 8;
    }
  }
  return Buffer.from(out);
}

// Secret nou: 20 de octeți aleatori (160 de biți, cât recomandă RFC 4226), în base32
export function genereazaSecret() {
  return base32Encode(crypto.randomBytes(20));
}

// Pasul de timp: numărul de perioade de 30 s de la 1 ianuarie 1970
export function pasCurent(ms = Date.now()) {
  return Math.floor(ms / 1000 / PERIOADA);
}

// Codul pentru un pas de timp: HMAC-SHA1 + „dynamic truncation” (RFC 4226)
export function codLaPas(secret, pas, cifre = CIFRE) {
  const contor = Buffer.alloc(8);
  contor.writeBigUInt64BE(BigInt(pas));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(contor).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const numar =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(numar % 10 ** cifre).padStart(cifre, "0");
}

// Verifică un cod. Întoarce pasul de timp potrivit sau null.
// pasMinim: pașii deja folosiți sunt refuzați, deci un cod nu merge de două ori.
export function verificaCod(secret, cod, { pasMinim = 0, ms = Date.now() } = {}) {
  const text = String(cod ?? "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(text)) return null;
  const acum = pasCurent(ms);
  for (let d = -TOLERANTA; d <= TOLERANTA; d++) {
    const pas = acum + d;
    if (pas < pasMinim) continue;
    const asteptat = Buffer.from(codLaPas(secret, pas));
    // comparare în timp constant: durata nu trădează câte cifre se potrivesc
    if (crypto.timingSafeEqual(asteptat, Buffer.from(text))) return pas;
  }
  return null;
}

// Adresa pe care o citește aplicația de autentificare din codul QR
export function otpauthUrl(secret, email, emitent = "FleetTrack") {
  const eticheta = `${encodeURIComponent(emitent)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({
    secret,
    issuer: emitent,
    algorithm: "SHA1",
    digits: String(CIFRE),
    period: String(PERIOADA),
  });
  return `otpauth://totp/${eticheta}?${params}`;
}
