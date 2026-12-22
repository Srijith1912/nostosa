// Open-Meteo: free place search and weather forecasts, no API key.
// https://open-meteo.com/en/docs/geocoding-api · https://open-meteo.com/en/docs
// Results are cached in memory, so repeated keystrokes and page loads don't
// hit the API again. When the forecast API refuses (its free limit is per IP
// address, shared on Render's free servers), MET Norway answers instead.

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 2000;
// The free forecast reaches this many days ahead, counting today
const FORECAST_DAYS = 16;

const cache = new Map();
const cached = async (key, ttl, load) => {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + ttl });
  return value;
};

const { dailyForecastMet } = require("./metNo");

const clean = (s) => String(s || "").trim().replace(/\s+/g, " ");

// "Hyderabad", "Telangana", "India" → "Hyderabad, Telangana, India", skipping
// an admin area that repeats the name ("Kyoto, Kyoto, Japan" → "Kyoto, Japan").
const fullName = (r) =>
  [r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : null, r.country].filter(Boolean).join(", ");

// GeoNames feature codes: PPLC capital, PPLA* admin seats, PPL populated place…
const placeType = (code = "") => {
  if (code.startsWith("PCL")) return "country";
  if (code.startsWith("ADM")) return "region";
  if (code.startsWith("PPL")) return "place";
  return "locality";
};

async function searchPlaces(query, count = 6) {
  const q = clean(query);
  if (q.length < 2) return [];
  return cached(`search:${q.toLowerCase()}:${count}`, CACHE_TTL_MS, async () => {
    const url = `${GEO_URL}?name=${encodeURIComponent(q)}&count=${count}&language=en&format=json`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Open-Meteo geocoding ${resp.status}`);
    const data = await resp.json();
    return (data.results || []).map((r) => ({
      id: String(r.id),
      name: fullName(r),
      shortName: r.name,
      region: r.admin1 || "",
      country: r.country || "",
      countryCode: r.country_code || "",
      placeType: placeType(r.feature_code),
      lat: r.latitude,
      lng: r.longitude,
      timezone: r.timezone || "auto",
      population: r.population || 0,
    }));
  });
}

// Best single match for a free-text destination like "Lisbon, Portugal" or
// "Hyderabad, Telangana, India". Searches on the first part, then prefers the
// result whose region/country matches the rest.
async function findPlace(destination) {
  const parts = clean(destination).split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const results = await searchPlaces(parts[0], 10);
  if (!results.length) return null;
  const rest = parts.slice(1).map((p) => p.toLowerCase());
  // A bare name ("Bali") is ambiguous: Open-Meteo's top hit can be a namesake
  // (Bāli, West Bengal). Callers that can should try a better lookup first.
  if (!rest.length) return results[0];
  const score = (r) =>
    rest.filter((p) => [r.region, r.country, r.countryCode].some((v) => v && v.toLowerCase() === p)).length;
  const best = [...results].sort((a, b) => score(b) - score(a))[0];
  // Open-Meteo is weak on regions ("Tuscany, Italy" finds Tuscany, Alberta),
  // so only trust it when the region or country matches what was asked for.
  return score(best) > 0 ? best : null;
}

// WMO weather codes → the condition names the client already has icons for.
const WMO = [
  [[0], "Clear", "clear sky"],
  [[1], "Clear", "mainly clear"],
  [[2], "Clouds", "partly cloudy"],
  [[3], "Clouds", "overcast"],
  [[45, 48], "Fog", "fog"],
  [[51, 53, 55, 56, 57], "Drizzle", "drizzle"],
  [[61, 63, 66, 80, 81], "Rain", "rain"],
  [[65, 67, 82], "Rain", "heavy rain"],
  [[71, 73, 75, 77, 85, 86], "Snow", "snow"],
  [[95, 96, 99], "Thunderstorm", "thunderstorm"],
];
const condition = (code) => {
  const hit = WMO.find(([codes]) => codes.includes(code));
  return hit ? { main: hit[1], description: hit[2] } : { main: "", description: "" };
};

// After Open-Meteo says no (429, or it's down), skip it for a while and ask
// MET Norway straight away
const RESTING_MS = 30 * 60 * 1000;
let restUntil = 0;

// Daily min/max and condition for start..end (YYYY-MM-DD, inclusive):
// Open-Meteo first, MET Norway when it refuses (MET reaches about 9 days, so
// days further out are left off).
async function dailyForecast(place, start, end) {
  return cached(`fc:${place.lat},${place.lng}:${start}:${end}`, 3 * 60 * 60 * 1000, async () => {
    if (Date.now() >= restUntil) {
      try {
        return await openMeteoDaily(place, start, end);
      } catch (err) {
        if (!err.upstream) throw err;
        restUntil = Date.now() + RESTING_MS;
        console.warn(`Weather: ${err.message}; using MET Norway for ${RESTING_MS / 60000} min`);
      }
    }
    try {
      return await dailyForecastMet(place, start, end);
    } catch (err) {
      throw new Error(`Open-Meteo resting, and ${err.message}`);
    }
  });
}

async function openMeteoDaily(place, start, end) {
  const url =
    `${FORECAST_URL}?latitude=${place.lat}&longitude=${place.lng}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
    `&timezone=${encodeURIComponent(place.timezone || "auto")}&start_date=${start}&end_date=${end}`;
  let resp;
  try {
    resp = await fetch(url);
  } catch (err) {
    throw Object.assign(new Error(`Open-Meteo unreachable (${err.message})`), { upstream: true });
  }
  if (!resp.ok) {
    // Open-Meteo says why in its body ({ error, reason }); keep it short.
    // A 400 is our request's fault (bad dates); anything else is theirs.
    const why = await resp.text().then((t) => t.slice(0, 160)).catch(() => "");
    throw Object.assign(new Error(`Open-Meteo forecast ${resp.status} ${why}`.trim()), { upstream: resp.status !== 400 });
  }
  const d = (await resp.json()).daily || {};
  return (d.time || []).map((date, i) => ({
    date,
    tempMax: Math.round(d.temperature_2m_max[i]),
    tempMin: Math.round(d.temperature_2m_min[i]),
    ...condition(d.weather_code[i]),
  }));
}

module.exports = { searchPlaces, findPlace, dailyForecast, FORECAST_DAYS };
