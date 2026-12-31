import axios from "axios";

const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/explore`
  : "/api/explore";

export const getDestinations = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.continent) params.append("continent", filters.continent);
  if (filters.budget) params.append("budget", filters.budget);
  if (filters.vibe) params.append("vibe", filters.vibe);
  if (filters.category) params.append("category", filters.category);

  const res = await axios.get(`${BASE}?${params.toString()}`);
  return res.data.destinations;
};

export const getTrending = async () => {
  const res = await axios.get(`${BASE}/trending`);
  return res.data; // { destinations, generatedAt, cached, stale? }
};

// Real destinations around a rounded point, for Explore's "Near you":
// [{ name, country (ISO code), lat, lng, km, wikidata }]
export const getNear = async (lat, lng) => {
  const res = await axios.get(`${BASE}/near`, { params: { lat, lng } });
  return res.data.places || [];
};
