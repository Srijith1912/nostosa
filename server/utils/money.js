// Money for group costs. Amounts are kept as whole minor units (cents, or
// yen) so sums never drift; minorDigits says how many a currency has.

const digitsCache = new Map();
function minorDigits(currency) {
  if (!digitsCache.has(currency)) {
    let d = 2;
    try {
      d = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
    } catch {
      d = 2;
    }
    digitsCache.set(currency, d);
  }
  return digitsCache.get(currency);
}

// 12.5 EUR → 1250 · 1200 JPY → 1200. null for anything that isn't a positive amount.
function toMinor(amount, currency) {
  const n = typeof amount === "string" ? Number(amount.replace(/,/g, "")) : Number(amount);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 10 ** minorDigits(currency));
}
const fromMinor = (minor, currency) => minor / 10 ** minorDigits(currency);

// Shares a whole number of minor units by weights, so the parts add up exactly
// (the leftover units go to the largest remainders, then by order).
function splitByWeights(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) parts[order[k][1]]++;
  return parts;
}

// Converts minor units between currencies at a rate (1 unit of `from` = rate `to`)
function convert(minor, from, to, rate) {
  if (from === to) return minor;
  return Math.round(fromMinor(minor, from) * rate * 10 ** minorDigits(to));
}

// The fewest payments that settle everyone: net is { userId: minor units },
// positive for people who are owed. Greedy: the biggest debtor pays the
// biggest creditor, again and again. Returns [{ from, to, amount }].
function settleUp(net) {
  const owed = Object.entries(net).filter(([, v]) => v > 0).map(([u, v]) => ({ u, v }));
  const owes = Object.entries(net).filter(([, v]) => v < 0).map(([u, v]) => ({ u, v: -v }));
  const out = [];
  while (owed.length && owes.length) {
    owed.sort((a, b) => b.v - a.v);
    owes.sort((a, b) => b.v - a.v);
    const c = owed[0];
    const d = owes[0];
    const amount = Math.min(c.v, d.v);
    if (amount > 0) out.push({ from: d.u, to: c.u, amount });
    c.v -= amount;
    d.v -= amount;
    if (!c.v) owed.shift();
    if (!d.v) owes.shift();
  }
  return out;
}

module.exports = { minorDigits, toMinor, fromMinor, splitByWeights, convert, settleUp };
