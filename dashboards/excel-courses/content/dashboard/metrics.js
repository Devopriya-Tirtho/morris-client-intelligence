const monthFormat = new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat("en-CA", { month: "short", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const countFormat = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 0 });
const rateFormat = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const may = "2026-05";
export const queryId = "excel-events";
export const number = n => countFormat.format(n);
export const rate = n => n == null ? "N/A" : rateFormat.format(n);
export const monthName = id => monthFormat.format(new Date(id + "-01T12:00:00Z"));
export const monthShort = id => shortMonth.format(new Date(id + "-01T12:00:00Z"));
export const dayName = date => dateFormat.format(new Date(date + "T12:00:00Z"));
export const sum = rows => rows.reduce((total, row) => total + row.registrations, 0);
export const phase = id => id < may ? "before" : id === may ? "may" : "after";
export const eventId = row => [row.date, row.level, row.location].join("|");
export const eventName = row => "Excel Level " + row.level;
export const plural = (n, singular, pluralForm = singular + "s") => number(n) + " " + (n === 1 ? singular : pluralForm);

export function monthSeries(rows) {
  if (!rows.length) return [];
  const ids = rows.map(row => row.date.slice(0, 7)).sort();
  const start = new Date(ids[0] + "-01T12:00:00Z");
  const result = [];
  for (let dt = start; dt.toISOString().slice(0, 7) <= ids[ids.length - 1]; dt.setUTCMonth(dt.getUTCMonth() + 1)) {
    const id = dt.toISOString().slice(0, 7);
    const events = rows.filter(row => row.date.startsWith(id));
    result.push({ id, month: monthName(id), events: events.length, registrations: sum(events), period: phase(id) });
  }
  return result;
}

export const basisLabels = { event: "Per event", total: "Total registrations", month: "Per month" };
export const basisUnits = { event: "registrations per event", total: "registrations", month: "registrations per month" };

export function comparePeriods(months, includeMay, basis) {
  function period(subset, label) {
    const registrations = sum(subset);
    const events = subset.reduce((total, month) => total + month.events, 0);
    const denominator = basis === "event" ? events : basis === "month" ? subset.length : 1;
    const value = subset.length && denominator ? registrations / denominator : null;
    return { label, registrations, events, months: subset.length, value, first: subset[0]?.id, last: subset[subset.length - 1]?.id };
  }
  const before = period(months.filter(row => row.id < may), "Before May");
  const after = period(months.filter(row => includeMay ? row.id >= may : row.id > may), includeMay ? "May onward" : "After May");
  return { before, after, ratio: before.value > 0 && after.value != null ? after.value / before.value : null };
}

export function rangeLabel(first, last) {
  if (!first || !last) return "No events";
  if (first === last) return monthName(first);
  const left = monthShort(first) + (first.slice(0, 4) === last.slice(0, 4) ? "" : " " + first.slice(0, 4));
  return left + " – " + monthShort(last) + " " + last.slice(0, 4);
}

export function rankEvents(rows) {
  const sorted = [...rows].sort((a, b) => b.registrations - a.registrations || a.date.localeCompare(b.date) || a.level - b.level);
  let rank = 0;
  return sorted.map((row, index) => {
    if (index === 0 || row.registrations !== sorted[index - 1].registrations) rank = index + 1;
    return { ...row, id: eventId(row), course: eventName(row), rank };
  });
}
