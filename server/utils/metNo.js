// MET Norway's Locationforecast: free, no key, worldwide, about 9 days ahead.
// https://api.met.no/weatherapi/locationforecast/2.0/documentation
// Used when Open-Meteo refuses (its free limit is per IP address, and Render's
// free servers share theirs with other apps). MET asks every caller to name
// itself in the User-Agent and to cache answers; we keep them for 3 hours.

const URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact";
const AGENT = "Nostosa/1.0 (+https://nostosa.vercel.app)";

// symbol_code (without _day/_night/_polartwilight) → the client's conditions,
// with a rank so a day shows its worst weather, like Open-Meteo's daily code.
function condition(symbol = "") {
  const s = symbol.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return { rank: 9, main: "Thunderstorm", description: "thunderstorm" };
  if (s.includes("snow") || s.includes("sleet")) return { rank: 8, main: "Snow", description: s.includes("sleet") ? "sleet" : "snow" };
  if (s.includes("heavyrain")) return { rank: 7, main: "Rain", description: "heavy rain" };
  if (s.includes("lightrain")) return { rank: 5, main: "Drizzle", description: "light rain" };
  if (s.includes("rain")) return { rank: 6, main: "Rain", description: "rain" };
  if (s === "fog") return { rank: 4, main: "Fog", description: "fog" };
  if (s === "cloudy") return { rank: 3, main: "Clouds", description: "overcast" };
  if (s === "partlycloudy") return { rank: 2, main: "Clouds", description: "partly cloudy" };
  if (s === "fair") return { rank: 1, main: "Clear", description: "mainly clear" };
  if (s === "clearsky") return { rank: 0, main: "Clear", description: "clear sky" };
  return { rank: -1, main: "", description: "" };
}

// The local date of a UTC time: by the place's time zone when we know it,
// else by its longitude (15° an hour), which is close enough to sort hours
// into days.
function localDate(iso, place) {
  const t = new Date(iso);
  if (place.timezone && place.timezone !== "auto") {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: place.timezone }).format(t);
    } catch {
      // an unknown zone: fall through to the longitude
    }
  }
  return new Date(t.getTime() + Math.round(place.lng / 15) * 3600 * 1000).toISOString().slice(0, 10);
}

// Daily min/max and condition for start..end (YYYY-MM-DD, inclusive), in the
// same shape as Open-Meteo's. Days MET doesn't reach yet are left out.
async function dailyForecastMet(place, start, end) {
  const lat = Number(place.lat).toFixed(4);
  const lon = Number(place.lng).toFixed(4);
  const resp = await fetch(`${URL}?lat=${lat}&lon=${lon}`, { headers: { "User-Agent": AGENT, Accept: "application/json" } });
  if (!resp.ok) throw new Error(`MET Norway ${resp.status}`);
  const series = (await resp.json())?.properties?.timeseries || [];

  const days = new Map();
  for (const step of series) {
    const date = localDate(step.time, place);
    if (date < start || date > end) continue;
    const d = step.data || {};
    const temp = d.instant?.details?.air_temperature;
    const symbol = (d.next_1_hours || d.next_6_hours || d.next_12_hours)?.summary?.symbol_code;
    const day = days.get(date) || { date, min: Infinity, max: -Infinity, steps: 0, cond: condition() };
    if (typeof temp === "number") {
      day.min = Math.min(day.min, temp);
      day.max = Math.max(day.max, temp);
      day.steps += 1;
    }
    const c = condition(symbol);
    if (c.rank > day.cond.rank) day.cond = c;
    days.set(date, day);
  }

  // A day with a single reading (the very end of the forecast) says too little
  return [...days.values()]
    .filter((d) => d.steps >= 2)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((d) => ({
      date: d.date,
      tempMax: Math.round(d.max),
      tempMin: Math.round(d.min),
      main: d.cond.main,
      description: d.cond.description,
    }));
}

module.exports = { dailyForecastMet };
