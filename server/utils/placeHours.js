// Opening hours for the days a place is planned on, read from OpenStreetMap's
// opening_hours value ("Tu-Su 10:00-18:00; Mo off", seasons, public holidays)
// with the opening_hours library.
//
// Times are wall-clock times at the place. Dates are built and read in the
// server's own time zone on both sides, so the zone itself never matters.

const OpeningHours = require("opening_hours");

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|easter|SH)\b/i;
const OPEN_END = /open end|closing time was guessed/i;

// "2027-03-08" → a local Date at midnight
const dayOf = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const isoOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

// 9:00 → "9:00 AM", 0:00 at the end of a day → "midnight"
function clock(date, isEnd) {
  const h = date.getHours();
  const m = date.getMinutes();
  if (isEnd && h === 0 && m === 0) return "midnight";
  if (h === 12 && m === 0) return "noon";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// What the hours say for one day:
// { open: true, text: "Open 9:00 AM – 6:00 PM", note? }
// { open: false, text: "Closed", why } (why: see whyClosed, for planned days)
// { open: null, text: "Hours unclear" } when the value only gives guesses
function describeDay(oh, date) {
  const next = addDays(date, 1);
  const early = date.getTime() + 6 * 3600e3;
  // Read on past midnight, so a bar open 6 PM – 2 AM shows its real closing
  // time, then keep what starts today, minus last night's leftover (open from
  // midnight until early morning, or a guessed "open end").
  const intervals = oh
    .getOpenIntervals(date, new Date(early + 24 * 3600e3))
    .filter(([from]) => from < next)
    .filter(([from, to]) => !(from.getTime() === date.getTime() && to.getTime() <= early));

  if (intervals.length === 0) return { open: false, text: "Closed" };
  if (intervals.length === 1 && intervals[0][0].getTime() === date.getTime() && intervals[0][1] >= next) {
    return intervals[0][2] ? { open: null, text: "Hours unclear" } : { open: true, text: "Open 24 hours" };
  }

  const parts = [];
  const notes = new Set();
  let openEnd = false;
  for (const [from, to, unknown, comment] of intervals) {
    if (unknown && OPEN_END.test(comment || "")) {
      openEnd = true; // the guessed stretch after a "+" closing time
      continue;
    }
    if (comment) notes.add(comment.trim().replace(/^./, (c) => c.toUpperCase()));
    parts.push(`${clock(from)} – ${clock(to, true)}`);
  }
  if (parts.length === 0) return { open: null, text: "Hours unclear" };
  const out = { open: true, text: `Open ${parts.join(", ")}${openEnd ? ", maybe later" : ""}` };
  if (notes.size) out.note = [...notes].join(". ");
  return out;
}

// Why a day is closed: "listed" (closed all week: shut for now, perhaps for
// works), "weekday" (the same weekday is closed the weeks before and after,
// like "closed on Mondays") or "date" (just that day, like a holiday).
function whyClosed(oh, date) {
  const monday = addDays(date, -((date.getDay() + 6) % 7));
  const weekShut = Array.from({ length: 7 }, (_, i) => describeDay(oh, addDays(monday, i))).every((d) => d.open === false);
  if (weekShut) return "listed";
  const before = describeDay(oh, addDays(date, -7));
  const after = describeDay(oh, addDays(date, 7));
  return before.open === false && after.open === false ? "weekday" : "date";
}

// raw: the opening_hours value · where: { lat, lng, countryCode }
// dates: ISO days the place is planned on (may be empty for an undated trip)
// → { days: { [iso]: day }, week: [{ day: "Mon", date, ...day }], seasonal }
//   or null when the value can't be read (shown as "hours not confirmed")
function hoursFor(raw, where, dates = []) {
  if (!raw) return null;
  // Sun times depend on the place's time zone, which we don't know here: say
  // the plain case in words and don't guess at anything fancier.
  if (/sunrise|sunset|dawn|dusk/i.test(raw)) {
    if (!/^\s*(Mo-Su\s+)?sunrise\s*-\s*sunset\s*$/i.test(raw)) return null;
    const day = { open: true, text: "Open sunrise to sunset" };
    return {
      days: Object.fromEntries(dates.map((iso) => [iso, day])),
      week: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => ({ day: d, ...day })),
      seasonal: false,
    };
  }
  let oh;
  try {
    oh = new OpeningHours(
      raw,
      { lat: where.lat, lon: where.lng, address: { country_code: where.countryCode || "", state: "" } },
      { tag_key: "opening_hours" },
    );
  } catch {
    return null;
  }

  try {
    const days = {};
    for (const iso of dates) {
      const day = describeDay(oh, dayOf(iso));
      if (day.open === false) day.why = whyClosed(oh, dayOf(iso));
      days[iso] = day;
    }

    // The week (Monday first) around the first planned day, or this week.
    const first = dates.length ? dayOf([...dates].sort()[0]) : new Date();
    const monday = addDays(new Date(first.getFullYear(), first.getMonth(), first.getDate()), -((first.getDay() + 6) % 7));
    // A closed day says why, so a page can tell "closed every Monday" from a holiday
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(monday, i);
      const day = describeDay(oh, date);
      if (day.open === false) day.why = whyClosed(oh, date);
      return { day: DAY_NAMES[date.getDay()], date: isoOf(date), ...day };
    });

    return { days, week, seasonal: MONTHS.test(raw) };
  } catch {
    return null;
  }
}

module.exports = { hoursFor };
