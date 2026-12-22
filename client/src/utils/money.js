// Money on the client, matching server/utils/money.js: amounts travel in
// minor units (cents, or whole yen), and a currency's digits come from Intl.

const digits = new Map();
export function minorDigits(currency) {
  if (!digits.has(currency)) {
    let d = 2;
    try {
      d = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
    } catch {
      d = 2;
    }
    digits.set(currency, d);
  }
  return digits.get(currency);
}

export const fromMinor = (minor, currency) => minor / 10 ** minorDigits(currency);

// "12.5" or "12,50" → 1250 (EUR); null when it isn't a number of zero or more
export function toMinor(text, currency) {
  const s = String(text ?? "").trim().replace(",", ".");
  if (!s) return 0;
  if (!/^\d*\.?\d*$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 10 ** minorDigits(currency)) : null;
}

// 1250, "EUR" → "€12.50" in the reader's own style
export function money(minor, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(fromMinor(minor, currency));
  } catch {
    return `${fromMinor(minor, currency)} ${currency}`;
  }
}

// The plain number for an input: 1250 → "12.50"
export const plain = (minor, currency) => fromMinor(minor, currency).toFixed(minorDigits(currency));

// Splits a whole (minor units) by weights; the leftover units go to the
// largest remainders, so the parts always add up (as on the server)
export function splitByWeights(total, weights) {
  const sum = weights.reduce((a, w) => a + w, 0);
  if (!sum) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let left = total - parts.reduce((a, p) => a + p, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left -= 1) parts[order[k][1]] += 1;
  return parts;
}
