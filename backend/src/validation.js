// Validare pe server: datele de la client nu sunt niciodată de încredere.
// Valorile fixe sunt identice cu ENUM-ul din database/schema.sql și cu
// frontend/src/constants.js, iar limitele cu cele din TirForm.jsx.
// Categoriile (tipul rutei) stau din Etapa 10 în tabela categorii, deci aici
// se verifică doar forma id-ului; existența lui o verifică cheia străină.
export const REMORCI = ["refrigerated", "curtainsider", "tanker"];
const NUME_MAX = 100;
const TEXT_MAX = 50;
// numele șoferului: doar litere (cu diacritice), spații, cratimă, punct, apostrof
const NUME_PERSOANA = /^[\p{L}][\p{L} .'-]*$/u;

// Câmp text obligatoriu, curățat de spații, cu lungime maximă
function verificaText(body, camp, eticheta, max, erori, date) {
  const valoare = body[camp];
  if (typeof valoare !== "string" || valoare.trim() === "") {
    erori.push(`${eticheta} este obligatoriu`);
  } else if (valoare.trim().length > max) {
    erori.push(`${eticheta} are maximum ${max} de caractere`);
  } else {
    date[camp] = valoare.trim();
  }
}

// partial = true pentru PATCH (se verifică doar câmpurile trimise)
export function valideazaTir(body, { partial = false } = {}) {
  const erori = [];
  const date = {};

  if (!partial || body.name !== undefined) {
    verificaText(body, "name", "name", NUME_MAX, erori, date);
  }

  if (!partial || body.driver !== undefined) {
    verificaText(body, "driver", "driver", TEXT_MAX, erori, date);
    if (date.driver !== undefined && !NUME_PERSOANA.test(date.driver)) {
      erori.push("driver poate conține doar litere, spații și cratimă");
      delete date.driver;
    }
  }

  if (!partial || body.destination !== undefined) {
    verificaText(body, "destination", "destination", TEXT_MAX, erori, date);
  }

  if (!partial || body.trailerType !== undefined) {
    const t = body.trailerType ?? "refrigerated";
    if (!REMORCI.includes(t)) {
      erori.push(`trailerType trebuie să fie una din: ${REMORCI.join(", ")}`);
    } else {
      date.trailerType = t;
    }
  }

  // null sau lipsă înseamnă fără categorie
  if (!partial || body.categorie_id !== undefined) {
    const c = body.categorie_id ?? null;
    if (c !== null && (!Number.isInteger(c) || c <= 0)) {
      erori.push("categorie_id trebuie să fie un id valid sau null");
    } else {
      date.categorie_id = c;
    }
  }

  if (body.arrived !== undefined) {
    if (typeof body.arrived !== "boolean") {
      erori.push("arrived trebuie să fie true sau false");
    } else {
      date.arrived = body.arrived;
    }
  } else if (!partial) {
    date.arrived = false;
  }

  return { erori, date };
}

// ---------------------------------------------------------------------------
// Șoferi, curse, mentenanță
// ---------------------------------------------------------------------------
export const PERMISE = ["C", "CE", "C1E"];
export const TIPURI_MENTENANTA = ["revizie", "reparatie", "anvelope", "itp"];
const TELEFON = /^[0-9+() -]{6,20}$/;
const OBSERVATII_MAX = 255;
const KM_MAX = 100000;
const COST_MAX = 10000000;

// Câmp text opțional: lipsă, null sau "" înseamnă null
function textOptional(body, camp, eticheta, max, erori, date, regula) {
  const v = body[camp];
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) {
    date[camp] = null;
  } else if (typeof v !== "string" || v.trim().length > max) {
    erori.push(`${eticheta} are maximum ${max} de caractere`);
  } else if (regula && !regula.test(v.trim())) {
    erori.push(`${eticheta} nu are un format valid`);
  } else {
    date[camp] = v.trim();
  }
}

// O dată calendaristică reală, în forma AAAA-LL-ZZ (de exemplu 2026-02-30 nu trece)
export function eData(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function valideazaSofer(body, { partial = false } = {}) {
  const erori = [];
  const date = {};

  if (!partial || body.nume !== undefined) {
    verificaText(body, "nume", "nume", TEXT_MAX, erori, date);
    if (date.nume !== undefined && !NUME_PERSOANA.test(date.nume)) {
      erori.push("nume poate conține doar litere, spații și cratimă");
      delete date.nume;
    }
  }
  if (!partial || body.telefon !== undefined) {
    textOptional(body, "telefon", "telefon", 20, erori, date, TELEFON);
  }
  if (!partial || body.permis !== undefined) {
    const p = body.permis ?? "CE";
    if (!PERMISE.includes(p)) {
      erori.push(`permis trebuie să fie una din: ${PERMISE.join(", ")}`);
    } else {
      date.permis = p;
    }
  }
  return { erori, date };
}

export function valideazaCursa(body) {
  const erori = [];
  const date = {};

  verificaText(body, "plecare", "plecare", TEXT_MAX, erori, date);
  verificaText(body, "destinatie", "destinatie", TEXT_MAX, erori, date);

  if (!eData(body.data_plecare)) {
    erori.push("data_plecare trebuie să fie o dată validă (AAAA-LL-ZZ)");
  } else {
    date.data_plecare = body.data_plecare;
  }

  const sosire = body.data_sosire ?? null;
  if (sosire === null || sosire === "") {
    date.data_sosire = null;
  } else if (!eData(sosire)) {
    erori.push("data_sosire trebuie să fie o dată validă (AAAA-LL-ZZ) sau lipsă");
  } else if (date.data_plecare && sosire < date.data_plecare) {
    erori.push("data_sosire nu poate fi înainte de data_plecare");
  } else {
    date.data_sosire = sosire;
  }

  const km = body.km ?? null;
  if (km === null || km === "") {
    date.km = null;
  } else if (!Number.isInteger(km) || km <= 0 || km > KM_MAX) {
    erori.push(`km trebuie să fie un număr întreg între 1 și ${KM_MAX}`);
  } else {
    date.km = km;
  }

  return { erori, date };
}

export function valideazaMentenanta(body) {
  const erori = [];
  const date = {};

  if (!eData(body.data)) {
    erori.push("data trebuie să fie o dată validă (AAAA-LL-ZZ)");
  } else {
    date.data = body.data;
  }

  if (!TIPURI_MENTENANTA.includes(body.tip)) {
    erori.push(`tip trebuie să fie una din: ${TIPURI_MENTENANTA.join(", ")}`);
  } else {
    date.tip = body.tip;
  }

  const cost = body.cost ?? 0;
  // cel mult două zecimale (bani), ca DECIMAL(10, 2) din schemă
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0 || cost >= COST_MAX ||
      Math.round(cost * 100) !== Number((cost * 100).toFixed(6))) {
    erori.push("cost trebuie să fie un număr pozitiv, cu cel mult două zecimale");
  } else {
    date.cost = Math.round(cost * 100) / 100;
  }

  textOptional(body, "observatii", "observatii", OBSERVATII_MAX, erori, date);

  return { erori, date };
}

// Id-urile din adresă vin ca text; se acceptă doar numere întregi pozitive
export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}
