// Place lookups for the destination field and the Planner's "is this a real
// place?" check. Mapbox (VITE_MAPBOX_TOKEN) is used when it's configured: it's
// best at regions and islands ("Tuscany", "Bali"). Without a token, or if
// Mapbox fails, the server's free Open-Meteo search takes over, so the
// dropdown and the check still work (e.g. on a laptop with no client .env).

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const API = `${import.meta.env.VITE_API_URL || ""}/api/geo/suggest`;

// Keep Mapbox's own order: it already ranks by prominence (Paris, France before
// Paris, Texas). Re-sorting by type used to break that, because Mapbox labels
// Paris, France "region + place" and Bali or Tuscany "region", so a small town
// tagged "place" jumped ahead. The only change: neighbourhood-level results
// ("16th arrondissement, Paris") drop below the cities, regions and countries.
const sortMatches = (features) => {
  const isLocality = (f) => (f.place_type || []).every((t) => t === "locality");
  return [...features.filter((f) => !isLocality(f)), ...features.filter(isLocality)];
};

// Throws when Mapbox is unavailable, so callers can fall back.
async function mapboxSearch(query, { autocomplete, limit }) {
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
    query,
  )}.json?access_token=${TOKEN}${autocomplete ? "&autocomplete=true" : ""}&types=place,country,region,locality&limit=${limit}&language=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Mapbox ${res.status}`);
  const data = await res.json();
  return sortMatches(data.features || []);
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

// Live autocomplete suggestions for the destination input. Returns up to 6
// candidates: { id, name, shortName, detail, placeType }.
export async function autocompleteDestinations(query) {
  const q = (query || "").trim();
  if (q.length < 2) return [];
  if (TOKEN) {
    try {
      const features = await mapboxSearch(q, { autocomplete: true, limit: 8 });
      if (features.length) {
        return features.slice(0, 6).map((f) => ({
          id: f.id,
          name: f.place_name,
          shortName: f.text,
          detail: detailOf(f.place_name, f.text),
          placeType: f.place_type?.[0] || "place",
        }));
      }
    } catch {
      // fall through to the server search
    }
  }
  try {
    return (await serverSearch(q, 6)).map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      detail: detailOf(p.name, p.shortName),
      placeType: p.placeType,
    }));
  } catch {
    return [];
  }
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
