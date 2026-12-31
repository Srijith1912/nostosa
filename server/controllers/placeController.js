// Place info for a saved trip's stops (see utils/placeInfo.js for how places
// are found and checked, utils/placeHours.js for the hours).
//
// The places come from a saved trip, or for the Planner's plan that isn't
// saved yet, from the request (POST /api/trips/places/preview: logged in,
// the same limits; anyone could save a trip with that plan anyway). Each place is looked up
// once for every user and cached (PlaceInfo). New places take a second or two
// each (OpenStreetMap allows one request a second for the whole app), so the
// answer comes after a few seconds with what's ready and `incomplete: true`;
// the lookups carry on, and asking again picks them up.

const PlaceInfo = require("../models/PlaceInfo");
const {
  destKey,
  lookupDestination,
  nominatimBusy,
  placeKey,
  placeWords,
  rangeKm,
  readCache,
  sleep,
  tokens,
  writeCache,
} = require("../utils/geo");
const { lookupPlaceInfo } = require("../utils/placeInfo");
const { hoursFor } = require("../utils/placeHours");

const MAX_PLACES = 40;
const WAIT_MS = 6000;
const MAX_WAITING = 60; // OpenStreetMap lookups queued across the app before new ones wait for a later ask
const FOUND_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const jobs = new Map(); // lookups under way, by cache key

// The place an activity names, as the map pins it (see MapView).
const placeOf = (a) => (typeof a.place === "string" ? a.place.trim() : a.name || a.title || "").slice(0, 120);

function findPlace(key, place, destination, want, dest) {
  if (!jobs.has(key)) {
    const job = lookupPlaceInfo(place, destination, want, dest)
      .then(async (result) => {
        const expiresAt = new Date(Date.now() + (result.found ? FOUND_TTL_MS : MISS_TTL_MS));
        const doc = { key, ...result, expiresAt };
        await PlaceInfo.replaceOne({ key }, doc, { upsert: true }).catch((error) =>
          console.error("PlaceInfo write error:", error.message),
        );
        return { ...doc, updatedAt: new Date() };
      })
      .finally(() => jobs.delete(key));
    job.catch((error) => console.error(`Place info lookup error (${place}):`, error.message));
    jobs.set(key, job);
  }
  return jobs.get(key);
}

const ACCESS = { yes: "Step-free", limited: "Step-free: partly", no: "Not step-free" };
const FEE = { yes: "Entry fee", no: "Free" };
// Things you see from outside at any hour: with no listed hours and no entry
// fee they read "Open any time", not "Hours not confirmed" (roads, squares,
// parks and the like are already `outdoor`)
const SEEN_FROM_OUTSIDE = new Set(["Monument", "Memorial", "Artwork", "City gate"]);

const wikiUrl = (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

// What the page gets for one place. `dates` are the ISO days it's planned on.
function toClient(rec, dates) {
  if (!rec?.found) return null;
  return {
    status: rec.status,
    name: rec.name,
    kind: rec.kind || null,
    about: rec.about || null,
    lat: rec.lat,
    lng: rec.lng,
    photo: rec.photo?.url ? { url: rec.photo.url, credit: rec.photo.credit || "", page: rec.photo.page || null } : null,
    fee: FEE[rec.fee] || null,
    access: ACCESS[rec.wheelchair] || null,
    website: rec.website || null,
    address: rec.address || null,
    // null when we have no hours we can read; `hoursExpected` says whether
    // that's worth mentioning (a museum, yes; a viewpoint or a park, no)
    hours: rec.openingHours ? hoursFor(rec.openingHours, rec, dates) : null,
    hoursExpected: !(rec.outdoor || (SEEN_FROM_OUTSIDE.has(rec.kind) && rec.fee !== "yes")),
    sources: {
      wikipedia: rec.wikiTitle ? wikiUrl(rec.wikiTitle) : null,
      openStreetMap: rec.osmType && rec.osmId ? `https://www.openstreetmap.org/${rec.osmType}/${rec.osmId}` : null,
      wikidata: rec.qid ? `https://www.wikidata.org/wiki/${rec.qid}` : null,
    },
    checked: rec.updatedAt || null,
  };
}

// → { places: { [place]: info | null }, incomplete }
// A place missing from `places` is still being looked up.
async function sendTripPlaces(res, trip) {
  const destination = String(trip.destination || "").trim().slice(0, 120);
  const start = trip.startDate ? new Date(trip.startDate).getTime() : null;

  // Every place with the days it's planned on
  const datesOf = new Map();
  (trip.generatedItinerary?.days || []).forEach((day, i) => {
    for (const activity of day.activities || []) {
      const place = placeOf(activity);
      if (!place) continue;
      if (!datesOf.has(place)) datesOf.set(place, new Set());
      if (start !== null) datesOf.get(place).add(new Date(start + i * DAY_MS).toISOString().slice(0, 10));
    }
  });
  const places = [...datesOf.keys()].slice(0, MAX_PLACES);
  if (!destination || places.length === 0) return res.status(200).json({ places: {}, incomplete: false });

  let dest = (await readCache([destKey(destination)])).get(destKey(destination));
  if (!dest) {
    try {
      dest = await lookupDestination(destination);
    } catch (error) {
      console.error("Destination lookup error:", error.message);
      return res.status(503).json({ message: "Place info is unavailable right now. Try again shortly." });
    }
    writeCache(destKey(destination), dest);
  }
  // Without a fix on the destination we can't tell the right place from a namesake.
  if (!dest.found) return res.status(200).json({ places: {}, incomplete: false });
  dest = { ...dest, rangeKm: rangeKm(dest) };

  const destWords = new Set(tokens(destination));
  const keyOf = (p) => placeKey(p, destination);
  let cached = new Map();
  try {
    const docs = await PlaceInfo.find({ key: { $in: places.map(keyOf) } }).lean();
    cached = new Map(docs.map((d) => [d.key, d]));
  } catch (error) {
    console.error("PlaceInfo read error:", error.message);
  }

  const found = {};
  const pending = [];
  for (const place of places) {
    const want = placeWords(place, destWords);
    if (want.length === 0) found[place] = null; // the "place" is just the destination
    else if (cached.has(keyOf(place))) found[place] = cached.get(keyOf(place));
    else if (jobs.has(keyOf(place)) || nominatimBusy() + pending.length < MAX_WAITING) pending.push({ place, want });
  }
  if (pending.length) {
    await Promise.race([
      Promise.all(
        pending.map(({ place, want }) =>
          findPlace(keyOf(place), place, destination, want, dest).then(
            (rec) => (found[place] = rec),
            () => {},
          ),
        ),
      ),
      sleep(WAIT_MS),
    ]);
  }

  const out = {};
  for (const place of places) {
    if (place in found) out[place] = toClient(found[place], [...datesOf.get(place)]);
  }
  res.status(200).json({ places: out, incomplete: places.some((p) => !(p in found)) });
}

module.exports = { sendTripPlaces };
