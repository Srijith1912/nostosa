import { getCountry } from "../services/geoService";

// Explore's "near you first": asked once, and the answer kept on this device
// (nostosa:near → { answer: "yes", lat, lng, country, at } or { answer: "no" }).
// The point is rounded to 0.1° (about 10 km) before it's kept or sent; the
// sorting happens here in the browser. Order: within 500 km by distance, then
// the rest of your country, then everything else by distance.

const KEY = "nostosa:near";
export const NEAR_KM = 500;
const round = (x) => Math.round(x * 10) / 10;

export function nearAnswer() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}
function save(value) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage off */
  }
}
export const sayNo = () => save({ answer: "no", at: Date.now() });
export const forgetNear = () => save(null);

// Asks the browser for the spot (it shows its own question the first time)
export function findNear() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("none"));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = round(pos.coords.latitude);
        const lng = round(pos.coords.longitude);
        let country = "";
        try {
          country = (await getCountry(lat, lng)).code || "";
        } catch {
          /* distance alone still sorts */
        }
        const value = { answer: "yes", lat, lng, country, at: Date.now() };
        save(value);
        resolve(value);
      },
      reject,
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

export function distanceKm(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// The destinations in "near you" order, each with km (null when it has no
// coordinates; those go last, in their own order)
export function nearFirst(list, near) {
  if (!near || near.answer !== "yes") return list;
  const rank = (d) => {
    if (typeof d.lat !== "number") return 3;
    if (d.km <= NEAR_KM) return 0;
    if (near.country && d.countryCodes?.includes(near.country)) return 1;
    return 2;
  };
  return list
    .map((d, i) => ({ ...d, km: typeof d.lat === "number" ? Math.round(distanceKm(near, d)) : null, i }))
    .sort((a, b) => rank(a) - rank(b) || (a.km ?? 0) - (b.km ?? 0) || a.i - b.i);
}

// "320 km away", "Near you" under 50 km
export const awayText = (km) => (km == null ? "" : km < 50 ? "Near you" : `${km.toLocaleString()} km away`);

// "PT" → "Portugal" (the browser knows the names)
let regions = null;
export const countryName = (code) => {
  if (!code) return "";
  try {
    regions ||= new Intl.DisplayNames(["en"], { type: "region" });
    return regions.of(code) || "";
  } catch {
    return "";
  }
};
