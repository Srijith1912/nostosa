// Weather via Open-Meteo (free, no key), or MET Norway when Open-Meteo
// refuses (utils/openMeteo.js). Open-Meteo forecasts about 16 days ahead, so
// when a trip has a start date inside that window we return the trip's own
// days; otherwise the next 5 days from today.
const { findPlace, dailyForecast, FORECAST_DAYS } = require("../utils/openMeteo");
const { destinationCenter } = require("./geoController");

// "Lisbon, Portugal": Open-Meteo's own search (fast), trusted only when the
// region or country matches. Otherwise, and for bare names like "Bali", the
// map's OpenStreetMap lookup (cached and shared with the pins), so the weather
// and the map agree on the place. Open-Meteo's top hit is the last resort.
async function placeFor(city) {
  const hasQualifier = city.includes(",");
  if (hasQualifier) {
    const place = await findPlace(city);
    if (place) return place;
  }
  const center = await destinationCenter(city).catch(() => null);
  if (center) {
    return { ...center, shortName: city.split(",")[0].trim(), region: "", country: "", timezone: "auto" };
  }
  return hasQualifier ? null : findPlace(city);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MET_DAYS = 9;
const DAY_MS = 24 * 60 * 60 * 1000;
const toISO = (d) => d.toISOString().slice(0, 10);
const addDays = (iso, n) => toISO(new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS));

// @desc    Forecast for a destination, for the trip's dates when possible
// @route   GET /api/weather?city=Lisbon, Portugal&start=2026-12-20&days=4
// @access  Protected
const getWeather = (req, res) => sendWeather(res, req.query);

// Answers a weather request for { city, start, days }. Shared trips call this
// with the trip's own destination and dates (see tripController.sharedWeather).
const sendWeather = async (res, { city, start: startParam, days: daysParam } = {}) => {
  try {
    city = typeof city === "string" ? city : "";
    if (!city.trim()) {
      return res.status(400).json({ message: "city is required" });
    }

    const place = await placeFor(city);
    if (!place) {
      return res.status(200).json({ available: true, forecast: [], city, notFound: true });
    }

    const today = toISO(new Date());
    let forecastEnd = addDays(today, FORECAST_DAYS - 1);
    const start = ISO_DATE.test(startParam || "") ? startParam : null;
    const days = Math.min(30, Math.max(1, parseInt(daysParam, 10) || 1));

    let mode = "upcoming";
    let from = today;
    let to = addDays(today, 4);
    let trip = null;

    if (start) {
      const tripEnd = addDays(start, days - 1);
      trip = { start, end: tripEnd };
      if (tripEnd < today) {
        trip.status = "past";
      } else if (start > forecastEnd) {
        trip.status = "beyond"; // too far ahead to forecast yet
      } else {
        mode = "trip";
        from = start < today ? today : start;
        to = tripEnd > forecastEnd ? forecastEnd : tripEnd;
        trip.status = from === start && to === tripEnd ? "covered" : "partial";
      }
    }

    let forecast = await dailyForecast(place, from, to);

    // MET Norway (the fallback) reaches only about 9 days: say what came back
    const last = forecast.at(-1)?.date;
    if (mode === "trip" && !last) {
      mode = "upcoming";
      from = today;
      to = addDays(today, 4);
      forecast = await dailyForecast(place, from, to);
      forecastEnd = addDays(today, MET_DAYS - 1);
      trip.status = "beyond";
    } else if (last && last < to) {
      to = last;
      forecastEnd = last;
      if (trip?.status === "covered") trip.status = "partial";
    }

    res.status(200).json({
      available: true,
      city: place.shortName,
      region: place.region,
      country: place.country,
      mode,
      from,
      to,
      forecastEnd,
      trip,
      forecast,
    });
  } catch (error) {
    console.error("Weather error:", error.message);
    // reason: the upstream's own words (no keys involved), so a failure on the
    // live server can be told apart from a bug here
    res.status(500).json({ message: "Server error fetching weather", reason: String(error.message || "").slice(0, 200), forecast: [] });
  }
};

module.exports = { getWeather, sendWeather };
