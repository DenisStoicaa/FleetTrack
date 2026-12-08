// Funcții mici de afișare, folosite de mai multe componente.

// "B 101 FLT · Volvo FH16" -> ["B 101 FLT", "Volvo FH16"]: numărul pe plăcuță, modelul în titlu.
// Un nume fără " · " (scris altfel în formular) rămâne întreg, fără model.
export function numarSiModel(name) {
  return name.includes(" · ") ? name.split(" · ") : [name, ""];
}

// "Ion Popescu" -> "IP", pentru avatarul șoferului
export function initiale(nume) {
  return nume
    .split(" ")
    .map((parte) => parte[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// Culoarea avatarului, aleasă din id-ul tirului (același tir are mereu aceeași culoare)
export function nuanta(id) {
  return (Number(id) * 67 + 20) % 360;
}

// "2026-11-02" -> "2 nov. 2026" (data vine de la server ca text, fără oră și fus orar)
const formatData = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export function formatZi(text) {
  return text ? formatData.format(new Date(`${text}T00:00:00Z`)) : "—";
}

// 2450 -> "2.450,00 lei"
const formatBani = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function formatLei(suma) {
  return `${formatBani.format(suma)} lei`;
}

// data de azi, AAAA-LL-ZZ, ca valoare inițială pentru câmpurile de tip date
export function azi() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
