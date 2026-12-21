import axios from "axios";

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

export const getTrips = async () => {
  const response = await axios.get(BASE, {
    headers: getAuthHeader(),
  });
  return response.data;
};

// Titles, places and dates only (no itineraries), for pickers and counts
export const getTripSummaries = async () => {
  const response = await axios.get(BASE, {
    params: { summary: 1 },
    headers: getAuthHeader(),
  });
  return response.data.trips;
};

export const deleteTripById = async (id) => {
  const response = await axios.delete(`${BASE}/${id}`, {
    headers: getAuthHeader(),
  });
  return response.data;
};

export const getTripById = async (id) => {
  const response = await axios.get(`${BASE}/${id}`, {
    headers: getAuthHeader(),
  });
  return response.data;
};

// updates: { title?, generatedItinerary? }
export const updateTrip = async (id, updates) => {
  const response = await axios.put(`${BASE}/${id}`, updates, {
    headers: getAuthHeader(),
  });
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
export const getTripPlaces = async (id) => {
  const response = await axios.get(`${BASE}/${encodeURIComponent(id)}/places`, { headers: getAuthHeader() });
  return response.data;
};

export const getSharedPlaces = async (shareId) => {
  const response = await axios.get(`${BASE}/shared/${encodeURIComponent(shareId)}/places`);
  return response.data;
};
