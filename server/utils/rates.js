// Exchange rates from Frankfurter (European Central Bank reference rates,
// free, no key). A rate is fetched for the cost's date (the last working day
// before it, as the ECB publishes) and saved on the cost, so totals never
// move later. Kept in memory for a day.

const BASE = "https://api.frankfurter.dev/v1";
const DAY = 24 * 60 * 60 * 1000;
const cache = new Map();
let currencies = null;

class RateError extends Error {}

async function getJSON(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!r.ok) throw new RateError(`Rates answered ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

// { code: name } for every currency the ECB publishes
async function listCurrencies() {
  if (currencies && Date.now() - currencies.at < DAY) return currencies.list;
  const list = await getJSON(`${BASE}/currencies`);
  currencies = { list, at: Date.now() };
  return list;
}

// The rate for 1 `from` in `to` on a date (YYYY-MM-DD; today or later uses the
// latest). Returns { rate, date } (the date the ECB rate is from).
async function getRate(from, to, day) {
  if (from === to) return { rate: 1, date: day };
  const today = new Date().toISOString().slice(0, 10);
  const when = !day || day >= today ? "latest" : day;
  const key = `${when}:${from}:${to}`;
  const hit = cache.get(key);
  if (hit && (when !== "latest" || Date.now() - hit.at < DAY / 4)) return hit.value;
  let body;
  try {
    body = await getJSON(`${BASE}/${when}?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`);
  } catch (err) {
    throw new RateError(err.message);
  }
  const rate = body?.rates?.[to];
  if (!rate) throw new RateError(`No rate for ${from} to ${to}`);
  const value = { rate, date: body.date };
  cache.set(key, { value, at: Date.now() });
  return value;
}

module.exports = { listCurrencies, getRate, RateError };
