// Turns trips and posts into what the profile shows: stamps, the next trip and
// the globe's pins.

// "Kyoto, Japan" → "Kyoto"
export const placeName = (place = "") => place.split(",")[0].trim();
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The word list of "Food, Nature and Art"
export const listed = (words) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

// Stored dates are midnight UTC of the day that was picked. Read them as a
// local day, so it doesn't shift with the time zone.
const localDay = (iso, plus = 0) => {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d + plus);
};
const show = (date, options) => date.toLocaleDateString(undefined, options);

export const tripEnd = (trip) => localDay(trip.startDate, (trip.duration || 1) - 1);
export const dayMonth = (date) => show(date, { month: "short", day: "numeric" });
export const tripMonth = (trip) =>
  trip.startDate ? show(localDay(trip.startDate), { month: "short", year: "numeric" }) : "Someday";
// Whole days until it starts; 0 or less once it has
export const daysUntil = (trip) => Math.ceil((localDay(trip.startDate).getTime() - Date.now()) / 86400000);

export const nextTrip = (trips) =>
  trips.filter((t) => t.phase === "ahead").sort((a, b) => a.startDate.localeCompare(b.startDate))[0] || null;

// The country of a trip: from its place on the map, or the end of its name
export const countryOf = (place, spots) => {
  const parts = place.split(",").map((p) => p.trim());
  return spots[place]?.country || (parts.length > 1 ? parts[parts.length - 1] : "");
};

// Every place the globe can pin, each once: trips first, then places that only
// have posts. A place that couldn't be found has no pin.
// → [{ id, kind, name, country, lat, lng, trip?, trips, posts, photo, query }]
const RANK = { ahead: 0, past: 1, someday: 2 };
const KIND = { ahead: "next", past: "done", someday: "dream" };

export function stopsFor(trips, posts, spots) {
  const stops = new Map();
  const at = (place) => {
    const spot = spots[place];
    if (!spot) return null;
    const id = `${spot.name}|${spot.country}`.toLowerCase();
    if (!stops.has(id)) {
      stops.set(id, { id, kind: "post", name: spot.name, country: spot.country, lat: spot.lat, lng: spot.lng, trips: [], posts: [], query: place });
    }
    return stops.get(id);
  };
  for (const trip of trips) at(trip.destination)?.trips.push(trip);
  for (const post of posts) if (post.destinationTag) at(post.destinationTag)?.posts.push(post);

  return [...stops.values()].map((s) => {
    // With several trips to one place, the card opens the most current
    const trip = [...s.trips].sort((a, b) => RANK[a.phase] - RANK[b.phase])[0];
    return { ...s, trip, kind: trip ? KIND[trip.phase] : "post", photo: s.posts.find((p) => p.imageUrl)?.imageUrl };
  });
}
