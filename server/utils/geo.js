// Shared helpers for looking places up: name matching, distances, the one
// Nominatim queue for the whole app (OpenStreetMap allows 1 request a second),
// and the GeoCache read/write. Used by the map pins (controllers/geoController)
// and the place info (utils/placeInfo).

const GeoCache = require("../models/GeoCache");

const USER_AGENT = "Nostosa/1.0 (+https://nostosa.vercel.app)";
const MISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // retry places we couldn't find after a week
const NOMINATIM_GAP_MS = 1100;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Name matching
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "the", "a", "an", "of", "at", "in", "on", "and", "to", "for", "by", "with",
  "de", "la", "le", "les", "el", "del", "di", "da", "du", "des",
]);

const stem = (t) => (t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t);

// Words found in lots of names. They count toward a match but can't make one on
// their own — "Temple" alone shouldn't match any temple in the city.
const GENERIC = new Set(
  [
    "temple", "shrine", "museum", "park", "market", "tower", "church", "cathedral", "basilica",
    "mosque", "palace", "garden", "beach", "square", "plaza", "street", "road", "bridge", "castle",
    "fort", "lake", "river", "mountain", "mount", "hill", "national", "old", "town", "city",
    "center", "centre", "district", "quarter", "art", "gallery", "house", "hall", "station", "bay",
    "island", "view", "viewpoint", "point", "forest", "falls", "waterfall", "cave", "harbor",
    "harbour", "port", "monument", "memorial", "library", "theatre", "theater", "opera", "zoo",
    "aquarium", "gate", "wall", "historic", "central", "food", "night", "local", "cafe",
    "restaurant", "bar", "visit", "explore", "tour", "walk", "stroll", "trip", "day", "morning",
    "afternoon", "evening", "lunch", "dinner", "breakfast", "sunset", "sunrise",
    // the same words in the languages place names often keep
    "musee", "museo", "museu", "jardin", "jardim", "parc", "parque", "piazza", "praca", "place",
    "chateau", "palais", "palazzo", "iglesia", "eglise", "kirche", "dom", "jinja", "jingu",
    "taisha", "dera", "ji", "pura", "wat",
  ].map(stem),
);

// "Sensō-ji Temple" -> "senso ji temple"
const normalize = (s) =>
  String(s)
    .replace(/ı/g, "i") // Turkish dotless i ("Topkapı") has no accent to strip
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const tokens = (s) =>
  normalize(s)
    .split(" ")
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);

// The words that identify a place, minus the destination's own name
// ("Lisbon Cathedral" in Lisbon -> ["cathedral"]).
const placeWords = (place, destWords) => [...new Set(tokens(place))].filter((t) => !destWords.has(t));

// Does a candidate's name refer to the place we want? Most of the distinctive
// words must be there ("High Line" must not match "High Bridge"); generic ones
// may be missing ("Louvre Museum" matches the article "Louvre").
// Returns null when the candidate has no Latin-script words to compare (a name
// only in Japanese, say) — the caller decides whether to trust it then.
function namesMatch(want, candidateName) {
  const words = new Set(tokens(candidateName));
  if (words.size === 0) return null;
  // Spacing varies between sources ("Sensoji" vs "Sensō-ji"), so a longer word
  // also counts if it appears in the name with the spaces squeezed out.
  const squeezed = normalize(candidateName).replace(/ /g, "");
  const has = (t) => words.has(t) || (t.length >= 4 && squeezed.includes(t));

  if (want.filter(has).length / want.length < 0.5) return false;
  const distinctive = want.filter((t) => !GENERIC.has(t));
  if (distinctive.length === 0) return want.every(has);
  return distinctive.filter(has).length / distinctive.length >= 0.6;
}

// ---------------------------------------------------------------------------
// Distance
// ---------------------------------------------------------------------------

function distanceKm(a, b) {
  const R = 6371;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Day-trip range: at least 300 km (Paris -> Mont-Saint-Michel), more for big
// destinations — a country-level trip like "Japan" spans its whole bounding box.
function rangeKm(dest) {
  if (!dest.bbox) return 300;
  const [minLng, minLat, maxLng, maxLat] = dest.bbox;
  const halfDiagonal = distanceKm({ lat: minLat, lng: minLng }, { lat: maxLat, lng: maxLng }) / 2;
  return Math.max(300, halfDiagonal * 1.5);
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

// Nominatim allows one request per second across the whole app, so every call
// goes through this queue.
let nominatimQueue = Promise.resolve();
let lastNominatimAt = 0;

let nominatimWaiting = 0;
const nominatimBusy = () => nominatimWaiting;

function nominatim(params, path = "search") {
  const run = async () => {
    const wait = lastNominatimAt + NOMINATIM_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastNominatimAt = Date.now();
    const qs = new URLSearchParams({ format: "jsonv2", "accept-language": "en", ...params });
    const res = await fetch(`https://nominatim.openstreetmap.org/${path}?${qs}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    return res.json();
  };
  nominatimWaiting++;
  const result = nominatimQueue.then(run).finally(() => nominatimWaiting--);
  nominatimQueue = result.catch(() => {});
  return result;
}

async function lookupDestination(destination) {
  const [r] = await nominatim({ q: destination, limit: "1" });
  if (!r) return { found: false };
  const [minLat, maxLat, minLng, maxLng] = r.boundingbox.map(Number);
  return {
    found: true,
    lat: Number(r.lat),
    lng: Number(r.lon),
    name: r.name,
    source: "nominatim",
    bbox: [minLng, minLat, maxLng, maxLat],
  };
}

const destKey = (destination) => `dest:${normalize(destination)}`;
const placeKey = (place, destination) => `place:${normalize(place)}|${normalize(destination)}`;

async function readCache(keys) {
  try {
    const docs = await GeoCache.find({ key: { $in: keys } }).lean();
    return new Map(docs.map((d) => [d.key, d]));
  } catch (error) {
    console.error("GeoCache read error:", error.message);
    return new Map();
  }
}

// Only definitive answers are cached; a timeout or HTTP error never is.
function writeCache(key, result) {
  const fields = { found: result.found };
  for (const f of ["lat", "lng", "name", "country", "source", "bbox"]) {
    if (result[f] !== undefined) fields[f] = result[f];
  }
  const update = result.found
    ? { $set: fields, $unset: { expiresAt: 1 } }
    : { $set: { ...fields, expiresAt: new Date(Date.now() + MISS_TTL_MS) } };
  GeoCache.updateOne({ key }, update, { upsert: true }).catch((error) =>
    console.error("GeoCache write error:", error.message),
  );
}

// Run `fn` over `items`, at most `limit` at a time.
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

module.exports = {
  USER_AGENT,
  MISS_TTL_MS,
  sleep,
  normalize,
  tokens,
  placeWords,
  namesMatch,
  distanceKm,
  rangeKm,
  nominatim,
  nominatimBusy,
  lookupDestination,
  destKey,
  placeKey,
  readCache,
  writeCache,
  mapLimit,
};
