// Sample trips for the dev-only My trips mockups (/mock/trips). No login, no API.
// Dates are counted from today, so the countdowns always read right.

const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const inDays = (n) => {
  const d = today();
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
export const localDay = (iso, plus = 0) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d + plus);
};

export const TRIPS = [
  {
    id: "rome", title: "A long weekend in Rome", destination: "Rome, Italy", start: inDays(-1), duration: 4,
    budget: "moderate", travelStyle: "balanced", travellers: "couple", interests: ["Food", "History"],
    places: { pinned: 14, total: 16 }, packing: { done: 22, total: 26 }, weather: "14° and sunny spells",
    shared: true, shown: false, posted: false, saved: inDays(-40),
    todayPlan: [
      { time: "9:00", title: "Colosseum and the Forum" },
      { time: "13:00", title: "Lunch in Monti" },
      { time: "17:30", title: "Sunset from the Pincio" },
    ],
  },
  {
    id: "lisbon", title: "Lisbon, slow and sunny", destination: "Lisbon, Portugal", start: inDays(23), duration: 5,
    budget: "moderate", travelStyle: "relaxed", travellers: "couple", interests: ["Food", "Art"],
    places: { pinned: 18, total: 21 }, packing: { done: 9, total: 31 }, shared: true, shown: false, saved: inDays(-12),
  },
  {
    id: "banff", title: "Banff in the snow", destination: "Banff, Canada", start: inDays(56), duration: 3,
    budget: "luxury", travelStyle: "adventurous", travellers: "friends", interests: ["Nature", "Adventure"],
    places: { pinned: 9, total: 9 }, packing: { done: 0, total: 24 }, shared: false, shown: false, saved: inDays(-5),
  },
  {
    id: "kyoto", title: "Kyoto in cherry season", destination: "Kyoto, Japan", start: inDays(105), duration: 8,
    budget: "moderate", travelStyle: "balanced", travellers: "solo", interests: ["Culture", "Food"],
    places: { pinned: 27, total: 30 }, packing: { done: 0, total: 28 }, shared: false, shown: false, saved: inDays(-2),
  },
  {
    id: "patagonia", title: "Patagonia, one day", destination: "Patagonia, Argentina", start: null, duration: 12,
    budget: "budget", travelStyle: "adventurous", travellers: "friends", interests: ["Nature", "Adventure"],
    places: { pinned: 11, total: 14 }, packing: { done: 0, total: 33 }, shared: false, shown: true, saved: inDays(-90),
  },
  {
    id: "iceland", title: "Iceland's ring road", destination: "Reykjavik, Iceland", start: null, duration: 10,
    budget: "moderate", travelStyle: "packed", travellers: "family", interests: ["Nature"],
    places: { pinned: 22, total: 25 }, packing: { done: 0, total: 30 }, shared: false, shown: false, saved: inDays(-20),
  },
  {
    id: "oslo", title: "Oslo before Christmas", destination: "Oslo, Norway", start: inDays(-16), duration: 4,
    budget: "moderate", travelStyle: "relaxed", travellers: "solo", interests: ["Culture"],
    places: { pinned: 12, total: 12 }, packing: { done: 25, total: 25 }, shared: true, shown: true, posted: false, saved: inDays(-60),
  },
  {
    id: "marrakech", title: "Riads and souks", destination: "Marrakech, Morocco", start: inDays(-62), duration: 4,
    budget: "budget", travelStyle: "balanced", travellers: "friends", interests: ["Food", "Shopping"],
    places: { pinned: 15, total: 17 }, packing: { done: 20, total: 20 }, shared: true, shown: true, posted: true, saved: inDays(-100),
  },
  {
    id: "positano", title: "Italy, top to toe", destination: "Positano, Italy", start: inDays(-180), duration: 12,
    budget: "luxury", travelStyle: "relaxed", travellers: "family", interests: ["Food", "Nature"],
    places: { pinned: 31, total: 36 }, packing: { done: 30, total: 30 }, shared: false, shown: false, posted: true, saved: inDays(-220),
  },
];

export const ONE_TRIP = TRIPS.filter((t) => t.id === "lisbon");

// "now" (under way), "ahead", "past" or "someday" (no dates)
export function phaseOf(trip) {
  if (!trip.start) return "someday";
  const now = today().getTime();
  if (now < localDay(trip.start).getTime()) return "ahead";
  if (now > localDay(trip.start, trip.duration - 1).getTime()) return "past";
  return "now";
}
export const daysTo = (trip) => Math.round((localDay(trip.start) - today()) / 86400000);
export const dayOfTrip = (trip) => Math.round((today() - localDay(trip.start)) / 86400000) + 1;
export const placeName = (place) => place.split(",")[0].trim();
export const countryOf = (place) => place.split(",").pop().trim();
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const shortDate = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const monthYear = (trip) =>
  trip.start ? localDay(trip.start).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "Someday";
// Open-Meteo forecasts reach about 16 days ahead
export const forecastFrom = (trip) => localDay(trip.start, -16);
export const countdown = (trip) => {
  const d = daysTo(trip);
  return d === 1 ? "Tomorrow" : `In ${plural(d, "day")}`;
};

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
export function sortTrips(trips, by) {
  const list = [...trips];
  if (by === "az") return list.sort((a, b) => a.title.localeCompare(b.title));
  if (by === "saved") return list.sort((a, b) => b.saved.localeCompare(a.saved));
  return list.sort((a, b) => {
    const pa = phaseOf(a);
    const pb = phaseOf(b);
    if (pa !== pb) return ORDER[pa] - ORDER[pb];
    if (pa === "past") return b.start.localeCompare(a.start);
    if (pa === "someday") return b.saved.localeCompare(a.saved);
    return a.start.localeCompare(b.start);
  });
}

export const matches = (trip, q) => {
  const s = q.trim().toLowerCase();
  return !s || `${trip.title} ${trip.destination}`.toLowerCase().includes(s);
};

export const statsOf = (trips) => ({
  countries: new Set(trips.map((t) => countryOf(t.destination))).size,
  days: trips.reduce((n, t) => n + t.duration, 0),
});

// The trip under way, else the next one
export const featuredOf = (trips) => sortTrips(trips.filter((t) => ["now", "ahead"].includes(phaseOf(t))), "soonest");
