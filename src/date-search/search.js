(() => {
'use strict';
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
});
function remainingDates(now = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map(p => [p.type, p.value]));
  const year = Number(parts.year), month = Number(parts.month), day = Number(parts.day);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({length: last - day + 1}, (_, i) => `${parts.year}-${parts.month}-${String(day + i).padStart(2, '0')}`);
}
function sortResults(rows) {
  return [...rows].sort((a,b) => a.date.localeCompare(b.date) || a.city.localeCompare(b.city,'pt-BR') || a.address.localeCompare(b.address,'pt-BR'));
}
globalThis.DetranDateSearch = Object.freeze({remainingDates, sortResults});
})();
