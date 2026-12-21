// Place info for the stops on a trip: a short description, a photo with its
// credit, opening hours, entry fee, step-free access, website and address,
// from free sources only.
//
// The hard part is knowing we found the right place. Names alone mislead: a
// search for "Colosseum" in OpenStreetMap returns a footpath named after it
// first, and "Belém Tower" finds the Belém district on Wikipedia. So a place
// is only "verified" when Wikipedia and OpenStreetMap point to the same
// Wikidata item (and roughly the same spot). Otherwise it's "partial" (one
// source matched by name and distance) or not found at all. Better no info
// than the wrong museum's hours.
//
//   1. Wikipedia search → the best-named article nearby → its Wikidata id
//   2. Nominatim (OpenStreetMap) with the article's title, then the place's
//      own name → the result tagged with the same Wikidata id
//   3. No article? Nominatim by name, and if that result carries a Wikidata
//      id, its English article through Wikidata
//   4. The article's photo, only if freely licensed, with its credit

const {
  USER_AGENT,
  distanceKm,
  namesMatch,
  nominatim,
  normalize,
  tokens,
} = require("./geo");

const WIKI_API = "https://en.wikipedia.org/w/api.php";
const SAME_SPOT_KM = 5; // Wikipedia's and OpenStreetMap's points for one big site can be a few km apart
const NEAR_KM = 0.5; // a name match this close to the article's point is the same place

const wikiFetch = async (params, host = WIKI_API) => {
  const qs = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  const res = await fetch(`${host}?${qs}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return res.json();
};

// A few Wikipedia lookups at a time across the whole app, to be polite.
let wikiActive = 0;
const wikiWaiting = [];
async function politely(fn) {
  if (wikiActive >= 4) await new Promise((r) => wikiWaiting.push(r));
  wikiActive++;
  try {
    return await fn();
  } finally {
    wikiActive--;
    wikiWaiting.shift()?.();
  }
}

const PAGE_PROPS = {
  prop: "coordinates|pageprops|description|extracts|pageimages",
  ppprop: "wikibase_item",
  exintro: "1",
  explaintext: "1",
  exsentences: "2",
  exlimit: "max",
  piprop: "name", // only freely licensed images by default
  colimit: "max",
};

// The article's opening, minus pronunciation guides and other asides in
// brackets ("The Colosseum (Italian: Colosseo [kolosˈsɛːo]) is…").
const cleanExtract = (text = "") =>
  text
    .replace(/\s*\((?:[^()]|\([^()]*\))*(?:[:;[\]ˈ]|listen|pronounced)(?:[^()]|\([^()]*\))*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;])/g, "$1")
    .trim();

const toWiki = (page) => {
  const c = page.coordinates?.[0];
  return {
    title: page.title,
    qid: page.pageprops?.wikibase_item || null,
    lat: c?.lat,
    lng: c?.lon,
    about: cleanExtract(page.extract),
    short: page.description || "",
    image: page.pageimage || null,
  };
};

// How much of what we want is in a name, counting every word (generic ones
// too), so "Belém Tower" prefers the article "Belém Tower" over "Belém, Lisbon".
function coverage(want, name) {
  const words = new Set(tokens(name));
  const squeezed = normalize(name).replace(/ /g, "");
  const has = (t) => words.has(t) || (t.length >= 4 && squeezed.includes(t));
  return want.filter(has).length / want.length;
}

async function wikiSearch(place, destination, want, dest) {
  const data = await politely(() =>
    wikiFetch({
      action: "query",
      generator: "search",
      gsrsearch: `${place} ${destination.split(",")[0]}`,
      gsrlimit: "5",
      ...PAGE_PROPS,
    }),
  );
  const pages = (data.query?.pages || []).sort((a, b) => a.index - b.index);
  let best = null;
  let bestScore = 0;
  for (const page of pages) {
    const w = toWiki(page);
    if (w.lat === undefined || !w.qid) continue;
    if (namesMatch(want, w.title) !== true) continue;
    if (distanceKm(dest, w) > dest.rangeKm) continue;
    const score = coverage(want, w.title);
    if (score > bestScore) {
      best = w;
      bestScore = score;
    }
  }
  return best;
}

// Closed for good? Wikidata's "state of use: permanently closed", or a "date
// of official closure" (Tsukiji's old fish market closed in 2018, and
// OpenStreetMap still tags the outer market with it). A closed place is never
// shown as the place on a trip. "Dissolved" dates aren't used: Hagia Sophia
// has two, for the churches that stood there before.
const PERMANENTLY_CLOSED = "Q104664889";
async function isClosed(qid) {
  const claims = async (property) =>
    (await politely(() => wikiFetch({ action: "wbgetclaims", entity: qid, property }, "https://www.wikidata.org/w/api.php")))
      .claims?.[property] || [];
  const use = await claims("P5817");
  if (use.some((c) => c.rank !== "deprecated" && c.mainsnak?.datavalue?.value?.id === PERMANENTLY_CLOSED)) return true;
  return (await claims("P3999")).some((c) => c.rank !== "deprecated");
}

// The English article for a Wikidata id (for places found in OpenStreetMap first).
async function wikiForQid(qid) {
  const entity = await politely(() =>
    wikiFetch(
      { action: "wbgetentities", ids: qid, props: "sitelinks", sitefilter: "enwiki" },
      "https://www.wikidata.org/w/api.php",
    ),
  );
  const title = entity.entities?.[qid]?.sitelinks?.enwiki?.title;
  if (!title) return null;
  const data = await politely(() => wikiFetch({ action: "query", titles: title, redirects: "1", ...PAGE_PROPS }));
  const page = data.query?.pages?.[0];
  return page && !page.missing ? toWiki(page) : null;
}

// The photo's credit, from its file page. Non-free files (fair use on
// Wikipedia) are never shown.
async function photoFor(file) {
  if (!file) return null;
  const data = await politely(() =>
    wikiFetch({
      action: "query",
      titles: `File:${file}`,
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "1000",
      iiextmetadatafilter: "Artist|LicenseShortName|NonFree",
    }),
  );
  const info = data.query?.pages?.[0]?.imageinfo?.[0];
  const meta = info?.extmetadata || {};
  if (!info || String(meta.NonFree?.value) === "true") return null;
  const artist = String(meta.Artist?.value || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  const license = String(meta.LicenseShortName?.value || "").trim();
  return {
    url: info.thumburl || info.url,
    credit: [artist || "Wikimedia Commons", license].filter(Boolean).join(" · "),
    page: info.descriptionurl,
  };
}

// ---------------------------------------------------------------------------
// OpenStreetMap
// ---------------------------------------------------------------------------

const osmSearch = (params) =>
  nominatim({ ...params, limit: "5", extratags: "1", namedetails: "1", addressdetails: "1" });

const osmName = (r) => r.namedetails?.["name:en"] || r.name || r.display_name?.split(",")[0] || "";
// Every name OpenStreetMap knows it by: current, English, old, alternative
// ("Miradouro da Graça" is now officially named after a poet).
const osmNames = (r) => [
  ...new Set(
    [r.name, ...Object.entries(r.namedetails || {}).filter(([k]) => /^(name|name:en|alt_name|old_name|official_name|short_name)$/.test(k)).flatMap(([, v]) => v.split(";"))]
      .map((n) => n && n.trim())
      .filter(Boolean),
  ),
];
const namedAs = (want, r) => osmNames(r).some((n) => namesMatch(want, n) === true);
const osmPoint = (r) => ({ lat: Number(r.lat), lng: Number(r.lon) });
// Matched by name alone, whole towns, districts and streets aren't stops.
const NOT_A_STOP = new Set(["boundary", "place", "highway"]);
// Areas rather than buildings: no opening hours expected.
const AREA = new Set(["boundary", "place", "highway", "natural", "waterway"]);

// "Museum", "Castle", "Food hall"… from OpenStreetMap's tags
// Checked in this order, so a castle that's also a "tourist attraction" is a
// Castle, and a palace that's now a museum is a Museum.
const KINDS = {
  tourism: {
    museum: "Museum", gallery: "Gallery", viewpoint: "Viewpoint", zoo: "Zoo", aquarium: "Aquarium",
    theme_park: "Theme park",
  },
  historic: {
    castle: "Castle", monument: "Monument", memorial: "Memorial", archaeological_site: "Archaeological site",
    ruins: "Ruins", fort: "Fort", palace: "Palace", city_gate: "City gate", monastery: "Monastery",
    church: "Church", tower: "Tower",
  },
  amenity: {
    restaurant: "Restaurant", cafe: "Café", bar: "Bar", pub: "Pub", food_court: "Food hall",
    marketplace: "Market", theatre: "Theatre", library: "Library", arts_centre: "Arts centre",
    concert_hall: "Concert hall", cinema: "Cinema", fountain: "Fountain", monastery: "Monastery",
  },
  leisure: { park: "Park", garden: "Garden", nature_reserve: "Nature reserve", water_park: "Water park", stadium: "Stadium" },
  natural: { beach: "Beach", peak: "Peak", cave_entrance: "Cave", volcano: "Volcano", hot_spring: "Hot spring" },
  shop: { bakery: "Bakery", pastry: "Bakery", mall: "Shopping centre", department_store: "Department store" },
  man_made: { tower: "Tower", lighthouse: "Lighthouse", bridge: "Bridge" },
  building: { cathedral: "Cathedral", church: "Church", temple: "Temple", mosque: "Mosque", castle: "Castle", palace: "Palace" },
  tourism_last: { attraction: "Sight", artwork: "Artwork" },
};
const WORSHIP = { christian: "Church", buddhist: "Temple", shinto: "Shrine", muslim: "Mosque", hindu: "Temple", jewish: "Synagogue" };
const OUTDOOR = new Set(["Viewpoint", "Park", "Garden", "Nature reserve", "Beach", "Peak", "Fountain", "Bridge", "Volcano"]);

function kindOf(r) {
  const tags = { ...(r.extratags || {}), [r.category]: r.type };
  tags.tourism_last = tags.tourism;
  if (tags.amenity === "place_of_worship") return WORSHIP[tags.religion] || "Place of worship";
  for (const [key, names] of Object.entries(KINDS)) {
    if (names[tags[key]]) return names[tags[key]];
  }
  return null;
}

// Number first in English-speaking countries ("221B Baker Street"), after the
// street elsewhere ("Rua de Belém 84").
const NUMBER_FIRST = new Set(["us", "gb", "ca", "au", "nz", "ie", "za", "sg", "ph", "in", "my", "hk"]);
function addressOf(r) {
  const a = r.address || {};
  const road = a.road || a.pedestrian || a.square || a.footway;
  if (!road) return null;
  const street = a.house_number
    ? NUMBER_FIRST.has(a.country_code) ? `${a.house_number} ${road}` : `${road} ${a.house_number}`
    : road;
  const town = a.city || a.town || a.village || a.municipality;
  return [street, town].filter(Boolean).join(", ");
}

function websiteOf(tags = {}) {
  let url = tags.website || tags["contact:website"] || tags.url;
  if (!url) return null;
  url = String(url).split(";")[0].trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The lookup
// ---------------------------------------------------------------------------

// want: the words that identify the place (placeWords in utils/geo)
// dest: the destination's lookup, with rangeKm
// Returns the fields stored in PlaceInfo. Throws when a source is down (so
// nothing is cached and the next request tries again).
async function lookupPlaceInfo(place, destination, want, dest) {
  if (want.length === 0) return { found: false };

  let wiki = await wikiSearch(place, destination, want, dest);
  if (wiki && (await isClosed(wiki.qid))) wiki = null;
  let osm = null;
  let verified = false;

  // By the article's title, by the trip's own words, then by name inside the
  // destination's area (the Vatican Museums aren't "in Rome, Italy").
  const queries = [...new Set([wiki && `${wiki.title}, ${destination}`, `${place}, ${destination}`].filter(Boolean))].map((q) => ({ q }));
  if (dest.bbox) queries.push({ q: wiki?.title || place, viewbox: dest.bbox.join(","), bounded: "1" });
  for (const params of queries) {
    const results = await osmSearch(params);
    if (wiki) {
      const same = results.find((r) => r.extratags?.wikidata === wiki.qid);
      if (same && distanceKm(wiki, osmPoint(same)) <= SAME_SPOT_KM) {
        osm = same;
        verified = true;
        break;
      }
      // Same name, right next to the article's point: the same place, but
      // OpenStreetMap doesn't link it to Wikidata, so it isn't verified.
      osm ||= results.find(
        (r) => !NOT_A_STOP.has(r.category) && namedAs(want, r) && distanceKm(wiki, osmPoint(r)) <= NEAR_KM,
      );
    } else {
      osm = results.find(
        (r) => !NOT_A_STOP.has(r.category) && namedAs(want, r) && distanceKm(dest, osmPoint(r)) <= dest.rangeKm,
      );
      if (osm) break;
    }
  }

  // Found in OpenStreetMap only: its Wikidata tag leads to the article,
  // unless that place has closed.
  if (!wiki && osm?.extratags?.wikidata) {
    const linked = await wikiForQid(osm.extratags.wikidata);
    if (linked && linked.lat !== undefined && distanceKm(linked, osmPoint(osm)) <= SAME_SPOT_KM && !(await isClosed(linked.qid))) {
      wiki = linked;
      verified = true;
    }
  }

  if (!wiki && !osm) return { found: false };

  const tags = osm?.extratags || {};
  const point = osm ? osmPoint(osm) : { lat: wiki.lat, lng: wiki.lng };
  const kind = (osm && kindOf(osm)) || null;
  const photo = wiki?.image ? await photoFor(wiki.image).catch(() => null) : null;

  return {
    found: true,
    status: verified ? "verified" : "partial",
    name: wiki?.title || osmName(osm),
    kind: kind || undefined,
    about: wiki?.about || undefined,
    lat: point.lat,
    lng: point.lng,
    qid: wiki?.qid, // never OpenStreetMap's own tag unchecked: it may point at another place
    wikiTitle: wiki?.title,
    osmType: osm?.osm_type,
    osmId: osm?.osm_id,
    openingHours: tags.opening_hours || undefined,
    countryCode: osm?.address?.country_code,
    outdoor: OUTDOOR.has(kind) || AREA.has(osm?.category),
    fee: ["yes", "no"].includes(tags.fee) ? tags.fee : undefined,
    wheelchair: ["yes", "limited", "no"].includes(tags.wheelchair) ? tags.wheelchair : undefined,
    website: websiteOf(tags) || undefined,
    address: osm ? addressOf(osm) || undefined : undefined,
    photo: photo || undefined,
  };
}

module.exports = { lookupPlaceInfo, coverage };
