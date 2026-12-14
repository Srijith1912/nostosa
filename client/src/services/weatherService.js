import axios from "axios";

const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/weather`
  : "/api/weather";

const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { Authorization: `Bearer ${token}` };
};

// With a trip start date (YYYY-MM-DD) and length, the server returns the
// trip's own days when they're within the forecast range (about 16 days).
export const getWeather = async (city, { start, days } = {}) => {
  const { data } = await axios.get(BASE, {
    params: { city, ...(start ? { start, days } : {}) },
    headers: getAuthHeader(),
  });
  return data; // { available, city, country, mode: "trip" | "upcoming", from, to, forecastEnd, trip, forecast: [...] }
};
