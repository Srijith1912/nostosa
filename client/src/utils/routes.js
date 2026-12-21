// Walking routes between a day's stops, for the map's route line and the
// "12 min walk" between stops. No components here.
//
// Mapbox's walking directions give the real route (free up to 100,000
// requests a month; one request covers a whole day, and each answer is kept
// in this browser). If Mapbox says no (the token only works on the live site
// and localhost:5173) or is down, a straight-line estimate stands in, worded
// "about" and drawn dashed.

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const CACHE_PREFIX = "nostosa:walk:";
const MAX_POINTS = 25; // Mapbox's limit per request
const WALK_SPEED = 1.3; // metres a second, an unhurried city pace
const DETOUR = 1.3; // streets are longer than a straight line

function straightMetres(a, b) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(s));
}

// A straight-line guess, for when Mapbox can't be asked.
export function estimateRoute(points) {
  const legs = points.slice(1).map((p, i) => {
    const distance = straightMetres(points[i], p) * DETOUR;
    return { distance, duration: distance / WALK_SPEED };
  });
  return { legs, line: points.map((p) => [p.lng, p.lat]), estimated: true };
}

const cacheKey = (points) => CACHE_PREFIX + points.map((p) => `${p.lng.toFixed(4)},${p.lat.toFixed(4)}`).join(";");

// The walking route through `points` ([{ lat, lng }], in visiting order).
// Resolves to { legs: [{ distance, duration }], line: [[lng, lat]], estimated }.
export async function walkingRoute(points) {
  if (points.length < 2) return null;
  if (!TOKEN || points.length > MAX_POINTS) return estimateRoute(points);
  const key = cacheKey(points);
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {
    // storage unavailable: ask again
  }
  try {
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
    const res = await fetch(
      `https://api.mapbox.com/directions/v5/mapbox/walking/${coords}?geometries=geojson&overview=full&access_token=${TOKEN}`,
    );
    if (!res.ok) throw new Error(`Directions ${res.status}`);
    const data = await res.json();
    const route = data.routes?.[0];
    if (!route) throw new Error("No route");
    const out = {
      legs: route.legs.map((l) => ({ distance: l.distance, duration: l.duration })),
      line: route.geometry.coordinates,
      estimated: false,
    };
    try {
      localStorage.setItem(key, JSON.stringify(out));
    } catch {
      // full or unavailable: fine, it's only a cache
    }
    return out;
  } catch {
    return estimateRoute(points);
  }
}

const km = (m) => (m < 950 ? `${Math.round(m / 50) * 50 || 50} m` : `${(m / 1000).toFixed(1)} km`);
const minutes = (s) => {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
};

// "12 min walk · 900 m", "about 12 min walk · 900 m" for a guess, and a
// nudge towards a ride for long ones
export function legText(leg, estimated) {
  const about = estimated ? "about " : "";
  if (leg.duration > 45 * 60) return `${km(leg.distance)} · ${about}${minutes(leg.duration)} on foot, or a short ride`;
  return `${about}${minutes(leg.duration)} walk · ${km(leg.distance)}`;
}

// "about 6 km on foot" for a whole day
export function dayWalkText(route) {
  if (!route?.legs?.length) return null;
  const total = route.legs.reduce((sum, l) => sum + l.distance, 0);
  return `${route.estimated ? "about " : ""}${km(total)} on foot`;
}
