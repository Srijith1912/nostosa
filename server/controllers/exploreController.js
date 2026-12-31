const destinations = require("../data/destinations");
const TrendingCache = require("../models/TrendingCache");
const OpenAI = require("openai");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Explore category keys; they match client/src/utils/categories.js.
const CATEGORY_KEYS = ["summits", "coastlines", "old-towns", "wildlands", "feasts", "countryside"];

const TRENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const getDestinations = (req, res) => {
  try {
    const { continent, budget, vibe, category } = req.query;

    let filtered = [...destinations];

    if (continent) {
      filtered = filtered.filter(
        (d) => d.continent.toLowerCase() === continent.toLowerCase(),
      );
    }
    if (budget) {
      filtered = filtered.filter(
        (d) => d.budget.toLowerCase() === budget.toLowerCase(),
      );
    }
    if (vibe) {
      filtered = filtered.filter(
        (d) => d.vibe.toLowerCase() === vibe.toLowerCase(),
      );
    }

    if (category) {
      const key = category.toLowerCase();
      filtered = filtered.filter((d) => (d.categories || []).includes(key));
    }

    res.json({ destinations: filtered });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch destinations" });
  }
};

const generateTrendingFromAI = async () => {
  const prompt = `List 8 currently popular and trending travel destinations for the upcoming season.
Pick a diverse mix across continents, budgets, and vibes. Avoid the same overdone picks every time.
Return ONLY this JSON:
{
  "destinations": [
    {
      "name": "City or Region",
      "country": "Country",
      "continent": "Africa|Asia|Europe|North America|South America|Oceania",
      "vibe": "adventurous|peaceful|relaxed",
      "category": "summits|coastlines|old-towns|wildlands|feasts|countryside",
      "budget": "budget|mid|high",
      "description": "1-2 sentence description (40-80 words) capturing what makes it special right now",
      "highlights": ["highlight 1", "highlight 2", "highlight 3"]
    }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.9,
    response_format: { type: "json_object" },
    max_tokens: 1800,
  });

  const parsed = JSON.parse(response.choices[0].message.content);
  const list = Array.isArray(parsed.destinations) ? parsed.destinations : [];

  return list.slice(0, 8).map((d, i) => ({
    id: `ai-${i + 1}`,
    name: d.name,
    country: d.country,
    continent: d.continent,
    vibe: (d.vibe || "relaxed").toLowerCase(),
    category: CATEGORY_KEYS.includes((d.category || "").toLowerCase()) ? d.category.toLowerCase() : "",
    budget: (d.budget || "mid").toLowerCase(),
    description: d.description || "",
    highlights: Array.isArray(d.highlights) ? d.highlights.slice(0, 4) : [],
    imageQuery: `${d.name} ${d.country}`,
    isTrending: true,
  }));
};

const getTrending = async (req, res) => {
  try {
    const cached = await TrendingCache.findOne({ key: "global" });
    // Invalidate caches generated before we switched from broken source.unsplash.com URLs
    // to imageQuery-driven Wikipedia photos. New entries have imageQuery; old ones don't.
    const cacheHasNewSchema =
      cached?.destinations?.length > 0 && cached.destinations.every((d) => d && d.imageQuery);
    const fresh =
      cached &&
      cacheHasNewSchema &&
      Date.now() - new Date(cached.generatedAt).getTime() < TRENDING_TTL_MS;

    if (fresh) {
      return res.json({
        destinations: cached.destinations,
        generatedAt: cached.generatedAt,
        cached: true,
      });
    }

    // Stale or missing — regenerate. If OpenAI fails, fall back to old cache (or empty array).
    let destinations = [];
    try {
      destinations = await generateTrendingFromAI();
    } catch (err) {
      console.error("trending AI generation failed:", err.message);
      if (cached) {
        return res.json({
          destinations: cached.destinations,
          generatedAt: cached.generatedAt,
          cached: true,
          stale: true,
        });
      }
      return res.json({ destinations: [], generatedAt: null, cached: false });
    }

    const updated = await TrendingCache.findOneAndUpdate(
      { key: "global" },
      { key: "global", generatedAt: new Date(), destinations },
      { upsert: true, new: true },
    );

    res.json({
      destinations: updated.destinations,
      generatedAt: updated.generatedAt,
      cached: false,
    });
  } catch (err) {
    console.error("getTrending error:", err);
    res.status(500).json({ message: "Failed to fetch trending destinations" });
  }
};

// GET /api/explore/near?lat=&lng= — real travel destinations around a point
// (data/nearPlaces.js, from Wikidata and Wikivoyage), for Explore's "Near
// you": the best known ones 40–500 km away (your own town left out), and if
// there are fewer than 4, the closest ones up to 1,000 km. The point is
// rounded to about 10 km before it's used, and nothing is kept.
const NEAR = require("../data/nearPlaces");
const kmBetween = (a, b, c, d) => {
  const t = Math.PI / 180;
  const x = Math.sin(((c - a) * t) / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(((d - b) * t) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
};
const getNear = (req, res) => {
  const lat = Math.round(Number(req.query.lat) * 10) / 10;
  const lng = Math.round(Number(req.query.lng) * 10) / 10;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ message: "lat and lng are needed" });
  }
  const all = NEAR.map(([name, plat, plng, country, guides, wikidata]) => ({ name, lat: plat, lng: plng, country, guides, wikidata, km: kmBetween(lat, lng, plat, plng) })).filter(
    (p) => p.km >= 40,
  );
  let places = all.filter((p) => p.km <= 500).sort((a, b) => b.guides - a.guides || a.km - b.km);
  if (places.length < 4) places = all.filter((p) => p.km <= 1000).sort((a, b) => a.km - b.km);
  res.set("Cache-Control", "public, max-age=86400");
  res.status(200).json({
    places: places.slice(0, 10).map((p) => ({ name: p.name, country: p.country, lat: p.lat, lng: p.lng, km: Math.round(p.km), wikidata: p.wikidata })),
  });
};

module.exports = { getDestinations, getTrending, getNear };
