import axios from "axios";
import { isOffline } from "./serverStatus";
import {
  forgetTrip, savedTrip, savedTrips, savePlaces, saveTrip as keepTrip, saveTrips, unreachable,
} from "../utils/offline";

const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/trips`
  : "/api/trips";

const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { Authorization: `Bearer ${token}` };
};

export const generateTrip = async (formData) => {
  const response = await axios.post(`${BASE}/generate`, formData, {
    headers: getAuthHeader(),
  });
  return response.data;
};

export const refineItinerary = async ({
  itinerary,
  history,
  userMessage,
  context,
}) => {
  const response = await axios.post(
    `${BASE}/refine`,
    { itinerary, history, userMessage, context },
    { headers: getAuthHeader() },
  );
  return response.data;
};

export const suggestDestination = async (input) => {
  const response = await axios.post(
    `${BASE}/suggest-destination`,
    { input },
    { headers: getAuthHeader() },
  );
  return response.data;
};

export const saveTrip = async (tripData) => {
  const response = await axios.post(`${BASE}/save`, tripData, {
    headers: getAuthHeader(),
  });
  return response.data;
};

// { trips }. When the server can't be reached, the copy saved on this device
// comes back instead, as { trips, offline: { savedAt } }.
export const getTrips = async () => {
  // No connection at all: the copy straight away, without waiting on the network
  const kept = isOffline() && savedTrips();
  if (kept) return { trips: kept.trips, offline: { savedAt: kept.savedAt } };
  try {
    const response = await axios.get(BASE, {
      headers: getAuthHeader(),
    });
    saveTrips(response.data?.trips);
    return response.data;
  } catch (err) {
    const copy = unreachable(err) && savedTrips();
    if (!copy) throw err;
    return { trips: copy.trips, offline: { savedAt: copy.savedAt } };
  }
};

// Titles, places and dates only (no itineraries), for pickers and counts.
// Only the trips you made, not the ones your groups share with you.
export const getTripSummaries = async () => {
  const response = await axios.get(BASE, {
    params: { summary: 1, mine: 1 },
    headers: getAuthHeader(),
  });
  return response.data.trips;
};

export const deleteTripById = async (id) => {
  const response = await axios.delete(`${BASE}/${id}`, {
    headers: getAuthHeader(),
  });
  forgetTrip(id);
  return response.data;
};

// The trip. Offline (or with the server unreachable) the copy saved on this
// device instead, as { trip, offline: { savedAt } }.
export const getTripById = async (id) => {
  const kept = isOffline() && savedTrip(id);
  if (kept) return { trip: kept.trip, offline: { savedAt: kept.savedAt } };
  try {
    const response = await axios.get(`${BASE}/${id}`, {
      headers: getAuthHeader(),
    });
    keepTrip(response.data?.trip || response.data);
    return response.data;
  } catch (err) {
    const copy = unreachable(err) && savedTrip(id);
    if (!copy) throw err;
    return { trip: copy.trip, offline: { savedAt: copy.savedAt } };
  }
};

// updates: { title?, generatedItinerary?, startDate?, notes?, baseVersion? }.
// With baseVersion, a save that someone else beat comes back as a 409 whose
// data is { conflict: true, trip, changedBy: { id, name } }.
export const updateTrip = async (id, updates) => {
  const response = await axios.put(`${BASE}/${id}`, updates, {
    headers: getAuthHeader(),
  });
  keepTrip(response.data?.trip || response.data);
  return response.data;
};

// A packing list for a saved trip that has none (the AI makes it from the
// plan); answers { trip }. Editors only.
export const makePackingList = async (id) => {
  const response = await axios.post(`${BASE}/${id}/packing-list`, {}, { headers: getAuthHeader() });
  keepTrip(response.data.trip);
  return response.data;
};

// A line for each stop with no place info ({ key, tip, ask }); the server
// makes the missing ones and answers the trip's whole list
export const makeStopTips = async (id, stops) => {
  const response = await axios.post(`${BASE}/${id}/stop-tips`, { stops }, { headers: getAuthHeader() });
  return response.data.stopTips || [];
};

// ---- Group trips: what changed, and members' suggested edits ----

export const getTripChanges = async (id) => {
  const response = await axios.get(`${BASE}/${id}/changes`, { headers: getAuthHeader() });
  return response.data.changes;
};

export const getSuggestions = async (id) => {
  const response = await axios.get(`${BASE}/${id}/suggestions`, { headers: getAuthHeader() });
  return response.data.suggestions;
};

// changes: { generatedItinerary?, title?, startDate?, baseVersion }
export const suggestChanges = async (id, changes) => {
  const response = await axios.post(`${BASE}/${id}/suggestions`, changes, { headers: getAuthHeader() });
  return response.data;
};

// Accepting answers with { trip }; declining with { declined: true }
export const decideSuggestion = async (id, sid, accept) => {
  const response = await axios.post(`${BASE}/${id}/suggestions/${sid}`, { accept }, { headers: getAuthHeader() });
  if (response.data?.trip) keepTrip(response.data.trip);
  return response.data;
};

export const withdrawSuggestion = async (id, sid) => {
  const response = await axios.delete(`${BASE}/${id}/suggestions/${sid}`, { headers: getAuthHeader() });
  return response.data;
};

// ---- Sharing: a read-only public link (/t/:shareId) ----

// Turn the link on or off. Returns { shareId } (null when off).
export const setTripSharing = async (id, enabled) => {
  const response = await axios.put(`${BASE}/${id}/share`, { enabled }, { headers: getAuthHeader() });
  return response.data;
};

// Show a trip on your profile or take it off. Showing it turns its link on.
// Returns { showOnProfile, shareId }.
export const setTripOnProfile = async (id, show) => {
  const response = await axios.put(`${BASE}/${id}/profile`, { show }, { headers: getAuthHeader() });
  return response.data;
};

// The public, read-only versions; no sign-in needed.
export const getSharedTrip = async (shareId) => {
  const response = await axios.get(`${BASE}/shared/${encodeURIComponent(shareId)}`);
  return response.data; // { trip: { ...trip, owner: { id, name, profilePicture } } }
};

export const getSharedPins = async (shareId) => {
  const response = await axios.get(`${BASE}/shared/${encodeURIComponent(shareId)}/pins`);
  return response.data; // same shape as getPins
};

export const getSharedWeather = async (shareId) => {
  const response = await axios.get(`${BASE}/shared/${encodeURIComponent(shareId)}/weather`);
  return response.data; // same shape as getWeather
};

// Remove a trip while the page is closing: a normal request could be cut off,
// so this one goes with keepalive. (My trips waits a few seconds, for Undo.)
export const removeTripOnLeave = (id) =>
  fetch(`${BASE}/${id}`, { method: "DELETE", headers: getAuthHeader(), keepalive: true }).catch(() => {});

// ---- Place info: hours, photo, basics and sources for a trip's stops ----
// Returns { places: { [place]: info | null }, incomplete }. A place missing
// from `places` is still being looked up: ask again in a few seconds.
// Offline, the place info saved with the trip's copy (when it was complete).
export const getTripPlaces = async (id) => {
  const kept = isOffline() && savedTrip(id)?.places;
  if (kept) return { places: kept, incomplete: false, offline: true };
  try {
    const response = await axios.get(`${BASE}/${encodeURIComponent(id)}/places`, { headers: getAuthHeader() });
    if (!response.data?.incomplete) savePlaces(id, response.data?.places || {});
    return response.data;
  } catch (err) {
    const places = unreachable(err) && savedTrip(id)?.places;
    if (!places) throw err;
    return { places, incomplete: false, offline: true };
  }
};

// Place info for the Planner's plan before it's saved: { places, incomplete }
export const previewPlaces = async (plan) => {
  const response = await axios.post(`${BASE}/places/preview`, plan, { headers: getAuthHeader() });
  return response.data;
};

export const getSharedPlaces = async (shareId) => {
  const response = await axios.get(`${BASE}/shared/${encodeURIComponent(shareId)}/places`);
  return response.data;
};

// The same lines for the Planner's plan before it's saved ({ destination, days, stops });
// answers only the new ones, which saving the trip sends along
export const previewStopTips = async (body) => {
  const response = await axios.post(`${BASE}/stop-tips/preview`, body, { headers: getAuthHeader() });
  return response.data.stopTips || [];
};
