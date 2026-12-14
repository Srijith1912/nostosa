// Place lookups for the destination field and the Planner's "is this a real
// place?" check. Mapbox (VITE_MAPBOX_TOKEN) is used when it's configured: it's
// best at cities, regions and islands ("Tuscany", "Bali"). Without a token, or
// if Mapbox fails, the server's free Open-Meteo search takes over, so the
// dropdown and the check still work (e.g. on a laptop with no client .env).
//
// The dropdown also asks Wikipedia, which covers what both of those miss:
// natural places ("Lake Como", "Sahara", "Patagonia", "Mount Fuji") and local
// names ("Wien" → Vienna, "Munchen" → Munich), via its redirects.

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const API = `${import.meta.env.VITE_API_URL || ""}/api/geo/suggest`;
const WIKI = "https://en.wikipedia.org/w/api.php";
const MAX_SUGGESTIONS = 6;

// Keep Mapbox's own order: it already ranks by prominence (Paris, France before
// Paris, Texas). Re-sorting by type used to break that, because Mapbox labels
// Paris, France "region + place" and Bali or Tuscany "region", so a small town
// tagged "place" jumped ahead. The only change: neighbourhood-level results
// ("16th arrondissement, Paris") drop below the cities, regions and countries.
const sortMatches = (features) => {
  const isLocality = (f) => (f.place_type || []).every((t) => t === "locality");
  return [...features.filter((f) => !isLocality(f)), ...features.filter(isLocality)];
};

// Throws when Mapbox is unavailable, so callers can fall back. keep(feature,
// index) filters on Mapbox's own ranking, before neighbourhoods move down.
async function mapboxSearch(query, { autocomplete, limit, keep = () => true }) {
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
    query,
  )}.json?access_token=${TOKEN}${autocomplete ? "&autocomplete=true" : ""}&types=place,country,region,locality&limit=${limit}&language=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Mapbox ${res.status}`);
  const data = await res.json();
  return sortMatches((data.features || []).filter(keep));
}

// Open-Meteo through our server: [{ name, shortName, region, country, placeType }]
async function serverSearch(query, limit) {
  const res = await fetch(`${API}?q=${encodeURIComponent(query)}&limit=${limit}`);
  if (!res.ok) throw new Error(`Place search ${res.status}`);
  return (await res.json()).places || [];
}

// "Hyderabad, Telangana, India" → "Telangana, India" (the line under the name)
const detailOf = (name, shortName) => {
  const rest = name.split(",").map((p) => p.trim());
  return rest[0] === shortName ? rest.slice(1).join(", ") : name;
};

// Accent- and case-free words: "São Paulo" → ["sao", "paulo"]
const fold = (str) =>
  (str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const words = (str) => fold(str).split(/[^a-z0-9]+/).filter(Boolean);

// Every typed word starts a word of the name: "big sur" matches Big Sur but not
// Bourg-Saint-Maurice, "iceland" doesn't match Ireland. Mapbox's fuzzy matching
// pads the list with such near-misses.
const matchesTyped = (query, name) => {
  const nameWords = words(name);
  return words(query).every((w) => nameWords.some((n) => n.startsWith(w)));
};

const distanceKm = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

// The same place from two sources: the same name, and within a region's width
// of each other (a region's centre differs between sources). Distance alone
// isn't enough: Munich would match one of its own neighbourhoods.
const samePlace = (a, b) => {
  if (fold(a.shortName) !== fold(b.shortName)) return false;
  return a.lat == null || b.lat == null || distanceKm(a, b) < 300;
};

const isLocality = (p) => p.placeType === "locality";

async function mapboxSuggestions(q) {
  // Mapbox's top answer stays even when matched on another name ("Köln" → Cologne)
  const keep = (f, i) => i === 0 || matchesTyped(q, f.text) || matchesTyped(q, f.matching_text);
  const features = await mapboxSearch(q, { autocomplete: true, limit: 8, keep });
  return features
    .map((f) => ({
      id: f.id,
      name: f.place_name,
      shortName: f.text,
      detail: detailOf(f.place_name, f.text) || (f.place_type?.includes("country") ? "Country" : ""),
      placeType: f.place_type?.[0] || "place",
      lng: f.center?.[0],
      lat: f.center?.[1],
    }));
}

async function serverSuggestions(q) {
  return (await serverSearch(q, MAX_SUGGESTIONS)).map((p) => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    detail: detailOf(p.name, p.shortName),
    placeType: p.placeType,
    lat: p.lat,
    lng: p.lng,
  }));
}

// Wikipedia articles that are destinations, judged by their short description
// ("Lake in Lombardy, Italy", "Capital of Bavaria, Germany").
const PLACE_WORDS =
  /\b(city|town|village|hamlet|capital|country|island|islands|archipelago|atoll|region|province|state|territory|county|district|municipality|commune|prefecture|borough|community|neighbou?rhood|suburb|lake|mountain|massif|volcano|peak|range|desert|national park|valley|canyon|gorge|bay|beach|coast|reef|river|falls|waterfall|glacier|fjord|peninsula|monolith|forest|rainforest|plateau|lagoon|oasis|ruins|archaeological|ancient|temple|citadel|fort|fortress|castle|palace|mausoleum|monument|site)\b/i;
const NOT_PLACE =
  /\b(railway|station|airport|club|team|stadium|arena|hotel|casino|festival|company|shipwreck|school|university|college|church|museum|building|bridge|road|street|highway|battle|film|song|album|band|ship|football|league|tournament|metro|constituency|electoral|diocese|airline|restaurant|zoo|radar|speedway|race|election|council|government|revolutionary|former|historical|defunct|abolished|proposed|development|housing)\b/i;
// Historical entities name a year: "Princely state (1724–1948)", "1871 revolutionary…"
const HAS_YEAR = /\b1\d{3}\b|\b20\d{2}\b/;
const wikiCache = new Map();

// "Lake in Lombardy, Italy" → "Italy"; descriptions with no comma name no country
const countryOf = (description) => {
  const parts = (description || "").split(",");
  const last = parts.length > 1 ? parts[parts.length - 1].trim() : "";
  return last && last.split(/\s+/).length <= 4 ? last : "";
};

async function wikiSuggestions(q) {
  const key = fold(q);
  if (wikiCache.has(key)) return wikiCache.get(key);
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    generator: "prefixsearch",
    gpssearch: q,
    gpslimit: "12",
    redirects: "1",
    prop: "coordinates|description|pageprops",
    ppprop: "disambiguation",
    coprimary: "primary",
    colimit: "12",
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${WIKI}?${params}`, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();
    // A redirect's own title is what matched the typing ("Wien" for Vienna)
    const typedAs = new Map((data.query?.redirects || []).map((r) => [r.to, r.from]));
    const pages = (data.query?.pages || []).sort((a, b) => a.index - b.index);
    const places = pages
      .filter((p) => {
        const desc = p.description || "";
        return (
          p.coordinates?.length &&
          !p.pageprops?.disambiguation &&
          PLACE_WORDS.test(desc) &&
          !NOT_PLACE.test(desc) &&
          !HAS_YEAR.test(desc) &&
          (matchesTyped(q, p.title) || matchesTyped(q, typedAs.get(p.title)))
        );
      })
      .map((p) => {
        const title = p.title.replace(/\s*\([^)]*\)$/, ""); // "Georgia (country)" → "Georgia"
        const shortName = title.split(",")[0]; // "Banff, Alberta" → "Banff"
        const country = countryOf(p.description);
        const name = country && !fold(title).endsWith(fold(country)) ? `${title}, ${country}` : title;
        return {
          id: `wiki-${p.pageid}`,
          name,
          shortName,
          detail: p.description,
          placeType: "wiki",
          typedAs: typedAs.get(p.title), // "Praha" when it matched as a redirect
          lat: p.coordinates[0].lat,
          lng: p.coordinates[0].lon,
        };
      });
    wikiCache.set(key, places);
    return places;
  } finally {
    clearTimeout(timer);
  }
}

// Live autocomplete suggestions for the destination input: up to 6 of
// { id, name, shortName, detail, placeType }.
//
// Order: Wikipedia's top place first, since its prefix search ranks by
// popularity ("Lake Como" means the Italian lake, "Wien" means Vienna); then
// the geocoder's cities, regions and countries; then up to two more Wikipedia
// places the geocoder missed; neighbourhoods last.
export async function autocompleteDestinations(query) {
  const q = (query || "").trim();
  if (q.length < 2) return [];

  const geocoder = (async () => {
    if (TOKEN) {
      try {
        const found = await mapboxSuggestions(q);
        if (found.length) return found;
      } catch {
        // fall through to the server search
      }
    }
    try {
      return await serverSuggestions(q);
    } catch {
      return [];
    }
  })();
  const wiki = q.length >= 3 ? wikiSuggestions(q).catch(() => []) : Promise.resolve([]);
  const [base, wikiPlaces] = await Promise.all([geocoder, wiki]);

  // Wikipedia's top place leads: the geocoder's copy of it when it has one
  // ("Praha" → its Prague, above Praha, Slovakia), else Wikipedia's own. An
  // exact name match from the geocoder beats a looser Wikipedia one, though:
  // "Ubud" is the town, not Ubud Monkey Forest.
  const exact = (p) => [p.shortName, p.typedAs].some((n) => n && fold(n) === fold(q));
  const wikiLeads = wikiPlaces[0] && (exact(wikiPlaces[0]) || !base.some(exact));
  const [top, ...moreWiki] = wikiLeads ? wikiPlaces : [null, ...wikiPlaces];
  const lead = top ? base.find((b) => samePlace(top, b)) || top : base.find(exact) || null;
  const others = base.filter((b) => b !== lead);
  const extra = moreWiki.filter((w) => !base.some((b) => samePlace(w, b))).slice(0, 2);
  const merged = [
    ...(lead ? [lead] : []),
    ...others.filter((p) => !isLocality(p)),
    ...extra,
    ...others.filter(isLocality),
  ];
  return merged
    .slice(0, MAX_SUGGESTIONS)
    .map(({ id, name, shortName, detail, placeType }) => ({ id, name, shortName, detail, placeType }));
}

const firstPart = (s) => s.toLowerCase().split(",")[0].trim();

export async function geocodeDestination(query) {
  const q = (query || "").trim();
  if (!q) return [];
  if (TOKEN) {
    try {
      const features = await mapboxSearch(q, { autocomplete: false, limit: 5 });
      return features.map((f) => ({
        name: f.place_name,
        placeType: f.place_type?.[0] || "place",
        relevance: f.relevance ?? 0,
      }));
    } catch {
      // fall through to the server search
    }
  }
  try {
    // Open-Meteo has no relevance score: treat a result as a strong match when
    // its name matches what was typed, a weak one otherwise.
    const want = firstPart(q);
    return (await serverSearch(q.split(",")[0], 5)).map((p) => ({
      name: p.name,
      placeType: p.placeType === "country" ? "country" : "place",
      relevance: firstPart(p.shortName).startsWith(want) || want.startsWith(firstPart(p.shortName)) ? 1 : 0.5,
    }));
  } catch {
    return [];
  }
}

// "Real" if the lookup returns at least one match with relevance > 0.6
// AND the top result type is a place / locality / region / country.
export async function isRealDestination(query) {
  const matches = await geocodeDestination(query);
  if (matches.length === 0) return { valid: false, matches: [] };
  const best = matches[0];
  const valid =
    best.relevance >= 0.6 &&
    ["place", "locality", "region", "country", "district"].includes(best.placeType);
  return { valid, matches };
}
