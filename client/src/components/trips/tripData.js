// What My trips works out from saved trips: where each one is in time, the
// tabs, sorting, packing progress and today's plan.

import { TRAVELLER_OPTIONS } from "../../utils/tripOptions";

const DAY = 86400000;

// Stored dates are midnight UTC of the picked day. Read them as a local day,
// so it doesn't shift with the time zone.
export const localDay = (iso, plus = 0) => {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d + plus);
};
export const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// "now" (under way), "ahead", "past" or "someday" (no dates)
export function phaseOf(trip) {
  if (!trip.startDate) return "someday";
  const now = today().getTime();
  if (now < localDay(trip.startDate).getTime()) return "ahead";
  if (now > localDay(trip.startDate, (trip.duration || 1) - 1).getTime()) return "past";
  return "now";
}
export const daysTo = (trip) => Math.round((localDay(trip.startDate) - today()) / DAY);
export const dayOfTrip = (trip) => Math.round((today() - localDay(trip.startDate)) / DAY) + 1;
export const placeName = (place = "") => place.split(",")[0].trim();
export const countryOf = (place = "") => place.split(",").pop().trim();
// Who is going, as a label colour (Solo teal, Couple blossom, …)
export const whoColor = (v) => TRAVELLER_OPTIONS.find((o) => o.value === v)?.color;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const shortDate = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const monthYear = (trip) =>
  trip.startDate ? localDay(trip.startDate).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "Someday";
export const countdown = (trip) => {
  const d = daysTo(trip);
  return d === 1 ? "Tomorrow" : `In ${plural(d, "day")}`;
};
// The weather service forecasts about 16 days ahead
export const FORECAST_DAYS = 16;

// How long a deleted trip waits, with an Undo, before it really goes
export const UNDO_MS = 6000;
export const forecastFrom = (trip) => localDay(trip.startDate, -FORECAST_DAYS);

export const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "someday", label: "Someday" },
  { id: "all", label: "All" },
];
const IN_TAB = {
  upcoming: (p) => p === "now" || p === "ahead",
  past: (p) => p === "past",
  someday: (p) => p === "someday",
  all: () => true,
};
export const inTab = (trips, tab) => trips.filter((t) => IN_TAB[tab](phaseOf(t)));

export const SORTS = [
  { value: "soonest", label: "Soonest first" },
  { value: "saved", label: "Recently saved" },
  { value: "az", label: "A to Z" },
];
const ORDER = { now: 0, ahead: 1, someday: 2, past: 3 };
const saved = (t) => t.createdAt || "";
export function sortTrips(trips, by) {
  const list = [...trips];
  if (by === "az") return list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  if (by === "saved") return list.sort((a, b) => saved(b).localeCompare(saved(a)));
  return list.sort((a, b) => {
    const pa = phaseOf(a);
    const pb = phaseOf(b);
    if (pa !== pb) return ORDER[pa] - ORDER[pb];
    if (pa === "past") return b.startDate.localeCompare(a.startDate);
    if (pa === "someday") return saved(b).localeCompare(saved(a));
    return a.startDate.localeCompare(b.startDate);
  });
}

export const matches = (trip, q) => {
  const s = q.trim().toLowerCase();
  return !s || `${trip.title} ${trip.destination}`.toLowerCase().includes(s);
};

export const statsOf = (trips) => ({
  countries: new Set(trips.map((t) => countryOf(t.destination).toLowerCase())).size,
  days: trips.reduce((n, t) => n + (Number(t.duration) || 0), 0),
});

// The trip under way first, then the next ones
export const comingUp = (trips) => sortTrips(trips.filter((t) => ["now", "ahead"].includes(phaseOf(t))), "soonest");

// How much of a trip's packing list is ticked. Read from what PackingList keeps
// in this browser (the same keys and item ids), so it matches the trip page.
const readJSON = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
export function packingOf(trip) {
  const key = trip._id;
  const checked = new Set(readJSON(`nostosa:packing:${key}`, []));
  const removed = new Set(readJSON(`nostosa:packing-removed:${key}`, []));
  const custom = readJSON(`nostosa:packing-custom:${key}`, []);
  const ids = [];
  (trip.generatedItinerary?.packingList || [])
    .filter((c) => c && c.category && Array.isArray(c.items))
    .forEach((c) => c.items.forEach((item, i) => ids.push(`${key}::${c.category}::${item}::${i}`)));
  const all = [...ids.filter((id) => !removed.has(id)), ...custom.map((c) => `${key}::custom::${c.id}`)];
  return { total: all.length, done: all.filter((id) => checked.has(id)).length };
}

// The named places in a trip's plan
export const placesIn = (trip) =>
  new Set(
    (trip.generatedItinerary?.days || []).flatMap((d) => (d.activities || []).map((a) => a.place).filter(Boolean)),
  ).size;

// The plan for today, while a trip is under way
export const todayPlan = (trip) => trip.generatedItinerary?.days?.[dayOfTrip(trip) - 1]?.activities || [];
