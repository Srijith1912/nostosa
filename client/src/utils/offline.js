// Copies kept on this device so saved trips can be read without a connection
// (the installed app, on a plane). Each successful load replaces its copy; when
// the server can't be reached, the services hand back the copy instead,
// marked with when it was saved. Copies belong to the account whose login is
// in this browser and are wiped on log out.
//
// nostosa:offline:me     { owner, savedAt, user }
// nostosa:offline:trips  { owner, savedAt, order: [id], trips: { id: { trip, savedAt, places? } } }

import { forgetDrafts } from "./drafts";
import { forgetPlans } from "./recentPlans";
import { forgetShares } from "./liveLocation";

const ME = "nostosa:offline:me";
const TRIPS = "nostosa:offline:trips";

// The account id inside the login token (its middle part is plain JSON)
function owner() {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)).id || null;
  } catch {
    return null;
  }
}

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value && value.owner && value.owner === owner() ? value : null;
  } catch {
    return null;
  }
}

// A full storage keeps the old copy; reading offline is a bonus, not a must
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or off */
  }
}

// No answer at all: offline, or the server is asleep or down. A refusal
// (401, 404, 500) is a real answer and never falls back to a copy.
export const unreachable = (err) => Boolean(err && !err.response && (err.request || err.code === "ERR_NETWORK"));

export function saveAccount(user) {
  const id = owner();
  if (id && user) write(ME, { owner: id, savedAt: Date.now(), user });
}

export const savedAccount = () => read(ME);

const tripStore = () => read(TRIPS) || { owner: owner(), savedAt: 0, order: [], trips: {} };

// After My trips loads: the list becomes the copy (trips deleted elsewhere go)
export function saveTrips(list) {
  const id = owner();
  if (!id || !Array.isArray(list)) return;
  const old = tripStore().trips;
  const trips = {};
  const now = Date.now();
  for (const t of list) {
    if (t?._id) trips[t._id] = { trip: t, savedAt: now, places: old[t._id]?.places };
  }
  write(TRIPS, { owner: id, savedAt: now, order: list.map((t) => t._id).filter(Boolean), trips });
}

export function savedTrips() {
  const store = read(TRIPS);
  if (!store?.savedAt) return null;
  return { savedAt: store.savedAt, trips: store.order.map((id) => store.trips[id]?.trip).filter(Boolean) };
}

// One trip opened, renamed or edited
export function saveTrip(trip) {
  const id = owner();
  if (!id || !trip?._id) return;
  const store = tripStore();
  const known = store.trips[trip._id];
  store.trips[trip._id] = { trip, savedAt: Date.now(), places: known?.places };
  if (!store.order.includes(trip._id)) store.order.unshift(trip._id);
  write(TRIPS, { ...store, owner: id });
}

export function savedTrip(tripId) {
  const entry = read(TRIPS)?.trips?.[tripId];
  return entry?.trip ? entry : null;
}

export function forgetTrip(tripId) {
  const store = read(TRIPS);
  if (!store) return;
  delete store.trips[tripId];
  store.order = store.order.filter((id) => id !== tripId);
  write(TRIPS, store);
}

// The place info for a trip's stops, kept once every place has been looked up
export function savePlaces(tripId, places) {
  const store = read(TRIPS);
  const entry = store?.trips?.[tripId];
  if (!entry) return;
  entry.places = places;
  write(TRIPS, store);
}

export function forgetCopies() {
  forgetDrafts(); // chat drafts go too
  forgetPlans(); // and the Planner's recent plans
  forgetShares(); // and any location being shared
  try {
    localStorage.removeItem(ME);
    localStorage.removeItem(TRIPS);
  } catch {
    /* storage off */
  }
}

// "today at 9:41", "yesterday at 18:02", "on 12 Dec"
export function savedWhen(time) {
  const d = new Date(time);
  const today = new Date();
  const days = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 86_400_000);
  const clock = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `today at ${clock}`;
  if (days === 1) return `yesterday at ${clock}`;
  return `on ${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}
