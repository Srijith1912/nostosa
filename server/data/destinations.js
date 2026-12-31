// The Explore destinations. Photos from Wikimedia Commons are kept in the app
// (client/public/destinations/, 720px wide, credits below): Wikimedia now
// rate-limits pictures linked from other sites, and phones often got none.
const destinations = [
  {
    id: 1,
    name: "Kyoto",
    country: "Japan",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 35.0116,
    lng: 135.7681,
    countryCodes: ["jp"],
    continent: "Asia",
    vibe: "peaceful",
    budget: "mid",
    categories: ["old-towns", "feasts"],
    hook: "Temples, tea and bamboo groves",
    description:
      "Ancient temples, bamboo forests, and tea ceremonies. A city where tradition breathes through every street.",
    highlights: [
      "Arashiyama Bamboo Grove",
      "Fushimi Inari Shrine",
      "Gion District",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80",
  },
  {
    id: 2,
    name: "Santorini",
    country: "Greece",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 36.3932,
    lng: 25.4615,
    countryCodes: ["gr"],
    continent: "Europe",
    vibe: "relaxed",
    budget: "high",
    categories: ["coastlines"],
    hook: "Whitewashed cliffs and wild sunsets",
    description:
      "Whitewashed cliffside villages, volcanic beaches, and sunsets that feel almost unreal.",
    highlights: ["Oia Sunset", "Red Beach", "Akrotiri Ruins"],
    imageUrl:
      "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=600&q=80",
  },
  {
    id: 3,
    name: "Patagonia",
    country: "Argentina & Chile",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -49.33,
    lng: -72.89,
    countryCodes: ["ar","cl"],
    continent: "South America",
    vibe: "adventurous",
    budget: "mid",
    categories: ["summits", "wildlands"],
    hook: "Granite peaks and blue glaciers",
    description:
      "Raw wilderness at the end of the world — glaciers, granite peaks, and epic trekking trails.",
    highlights: [
      "Torres del Paine",
      "Perito Moreno Glacier",
      "Los Glaciares NP",
    ],
    imageUrl:
      "/destinations/patagonia.jpg",
    photoCredit: {
      author: "Prissantenbär",
      license: "Public domain",
      source: "https://commons.wikimedia.org/wiki/File:Fitz_Roy_1.jpg",
    },
  },
  {
    id: 4,
    name: "Marrakech",
    country: "Morocco",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 31.6295,
    lng: -7.9811,
    countryCodes: ["ma"],
    continent: "Africa",
    vibe: "adventurous",
    budget: "budget",
    categories: ["old-towns", "feasts"],
    hook: "Souks, spice and riad courtyards",
    description:
      "A sensory overload in the best way — spice-filled souks, riads, and the electric energy of Jemaa el-Fna.",
    highlights: ["Medina Souks", "Bahia Palace", "Majorelle Garden"],
    imageUrl:
      "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=600&q=80",
  },
  {
    id: 5,
    name: "New Zealand South Island",
    country: "New Zealand",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -44,
    lng: 170.5,
    countryCodes: ["nz"],
    continent: "Oceania",
    vibe: "adventurous",
    budget: "high",
    categories: ["summits", "wildlands"],
    hook: "Fjords, glaciers and alpine lakes",
    description:
      "Fjords, glaciers, bungee jumping, and landscapes straight out of Middle Earth.",
    highlights: ["Milford Sound", "Queenstown", "Franz Josef Glacier"],
    imageUrl:
      "/destinations/new-zealand-south-island.jpg",
    photoCredit: {
      author: "Maros Mraz",
      license: "CC BY-SA 3.0",
      source: "https://commons.wikimedia.org/wiki/File:Milford_Sound_(New_Zealand).JPG",
    },
  },
  {
    id: 6,
    name: "Amalfi Coast",
    country: "Italy",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 40.634,
    lng: 14.6027,
    countryCodes: ["it"],
    continent: "Europe",
    vibe: "relaxed",
    budget: "high",
    categories: ["coastlines", "feasts"],
    hook: "Lemon groves above the sea",
    description:
      "Dramatic cliffside villages, turquoise coves, limoncello, and la dolce vita at its finest.",
    highlights: ["Positano", "Path of the Gods", "Ravello Gardens"],
    imageUrl:
      "/destinations/amalfi-coast.jpg",
    photoCredit: {
      author: "JeCCo",
      license: "CC BY 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Positano_Sunset.JPG",
    },
  },
  {
    id: 7,
    name: "Bali",
    country: "Indonesia",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -8.4095,
    lng: 115.1889,
    countryCodes: ["id"],
    continent: "Asia",
    vibe: "peaceful",
    budget: "budget",
    categories: ["coastlines", "countryside"],
    hook: "Rice terraces and temple dawns",
    description:
      "Rice terraces, spiritual temples, surf breaks, and a culture that makes you slow down.",
    highlights: ["Ubud Rice Terraces", "Tanah Lot Temple", "Seminyak Beach"],
    imageUrl:
      "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80",
  },
  {
    id: 8,
    name: "Iceland",
    country: "Iceland",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 64.9631,
    lng: -19.0208,
    countryCodes: ["is"],
    continent: "Europe",
    vibe: "adventurous",
    budget: "high",
    categories: ["summits", "wildlands"],
    hook: "Waterfalls, lava and northern lights",
    description:
      "Northern lights, volcanic hot springs, waterfalls, and surreal landscapes unlike anywhere else on Earth.",
    highlights: ["Northern Lights", "Golden Circle", "Blue Lagoon"],
    imageUrl:
      "https://images.unsplash.com/photo-1476610182048-b716b8518aae?w=600&q=80",
  },
  {
    id: 9,
    name: "Cape Town",
    country: "South Africa",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -33.9249,
    lng: 18.4241,
    countryCodes: ["za"],
    continent: "Africa",
    vibe: "adventurous",
    budget: "mid",
    categories: ["coastlines", "wildlands"],
    hook: "Where the mountain meets two oceans",
    description:
      "Mountain meets ocean — incredible food, wildlife day trips, and Table Mountain looming over everything.",
    highlights: ["Table Mountain", "Cape Point", "Boulders Beach Penguins"],
    imageUrl:
      "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?w=600&q=80",
  },
  {
    id: 10,
    name: "Banff",
    country: "Canada",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 51.1784,
    lng: -115.5708,
    countryCodes: ["ca"],
    continent: "North America",
    vibe: "adventurous",
    budget: "mid",
    categories: ["summits"],
    hook: "Turquoise lakes under Rocky peaks",
    description:
      "Turquoise glacial lakes, snow-capped Rockies, and wildlife around every corner.",
    highlights: ["Lake Louise", "Moraine Lake", "Icefields Parkway"],
    imageUrl:
      "/destinations/banff.jpg",
    photoCredit: {
      author: "Gorgo",
      license: "Public domain",
      source: "https://commons.wikimedia.org/wiki/File:Moraine_Lake_17092005.jpg",
    },
  },
  {
    id: 11,
    name: "Lisbon",
    country: "Portugal",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 38.7223,
    lng: -9.1393,
    countryCodes: ["pt"],
    continent: "Europe",
    vibe: "relaxed",
    budget: "budget",
    categories: ["old-towns", "feasts"],
    hook: "Trams, tiles and custard tarts",
    description:
      "Sun-soaked tiles, Fado music drifting from alleyways, and one of Europe's most underrated food scenes.",
    highlights: ["Alfama District", "Belém Tower", "Time Out Market"],
    imageUrl:
      "/destinations/lisbon.jpg",
    photoCredit: {
      author: "Michael Meraner",
      license: "CC BY 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Lisbon_in_a_day_-_Tram_28_Alfama_(39271341600).jpg",
    },
  },
  {
    id: 12,
    name: "Maldives",
    country: "Maldives",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 3.2028,
    lng: 73.2207,
    countryCodes: ["mv"],
    continent: "Asia",
    vibe: "relaxed",
    budget: "high",
    categories: ["coastlines"],
    hook: "Overwater villas and glassy lagoons",
    description:
      "Overwater bungalows, crystal lagoons, and the clearest water you'll ever see.",
    highlights: [
      "Overwater Villas",
      "Snorkeling Reefs",
      "Bioluminescent Beach",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?w=600&q=80",
  },
  {
    id: 13,
    name: "Colombia",
    country: "Colombia",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 4.5709,
    lng: -74.2973,
    countryCodes: ["co"],
    continent: "South America",
    vibe: "adventurous",
    budget: "budget",
    categories: ["countryside", "old-towns"],
    hook: "Coffee hills and Caribbean colour",
    description:
      "Colorful colonial cities, coffee region highlands, and a warmth and energy that gets under your skin.",
    highlights: ["Cartagena Old City", "Coffee Region", "Lost City Trek"],
    imageUrl:
      "/destinations/colombia.jpg",
    photoCredit: {
      author: "Angela Calle and Daniel Di Palma",
      license: "CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Valle_del_cocora_-_general_view.jpg",
    },
  },
  {
    id: 14,
    name: "Prague",
    country: "Czech Republic",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 50.0755,
    lng: 14.4378,
    countryCodes: ["cz"],
    continent: "Europe",
    vibe: "peaceful",
    budget: "budget",
    categories: ["old-towns"],
    hook: "Spires, bridges and beer halls",
    description:
      "Fairy-tale spires, cobbled squares, and one of Europe's best-preserved medieval city centers.",
    highlights: ["Charles Bridge", "Old Town Square", "Prague Castle"],
    imageUrl:
      "https://images.unsplash.com/photo-1541849546-216549ae216d?w=600&q=80",
  },
  {
    id: 15,
    name: "Vietnam",
    country: "Vietnam",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 14.0583,
    lng: 108.2772,
    countryCodes: ["vn"],
    continent: "Asia",
    vibe: "adventurous",
    budget: "budget",
    categories: ["feasts"],
    hook: "Street food and limestone bays",
    description:
      "Limestone karsts, street food at every corner, ancient towns, and a journey through breathtaking landscapes.",
    highlights: ["Ha Long Bay", "Hoi An Old Town", "Phong Nha Caves"],
    imageUrl:
      "https://images.unsplash.com/photo-1528127269322-539801943592?w=600&q=80",
  },
  {
    id: 16,
    name: "Tuscany",
    country: "Italy",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 43.35,
    lng: 11,
    countryCodes: ["it"],
    continent: "Europe",
    vibe: "relaxed",
    budget: "mid",
    categories: ["countryside"],
    hook: "Cypress roads and long lunches",
    description:
      "Rolling vineyards, Renaissance art, hilltop villages, and pasta that ruins all other pasta forever.",
    highlights: [
      "Florence Duomo",
      "Siena Piazza del Campo",
      "Chianti Wine Region",
    ],
    imageUrl:
      "/destinations/tuscany.jpg",
    photoCredit: {
      author: "Enrico Pighetti",
      license: "CC BY 2.0",
      source: "https://commons.wikimedia.org/wiki/File:San_Quirico_d'Orcia_-_typical_farmhouse_on_hill_in_autumn.jpg",
    },
  },
  {
    id: 17,
    name: "Tanzania",
    country: "Tanzania",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -6.369,
    lng: 34.8888,
    countryCodes: ["tz"],
    continent: "Africa",
    vibe: "adventurous",
    budget: "high",
    categories: ["wildlands"],
    hook: "Serengeti safaris, Zanzibar sands",
    description:
      "The Serengeti, Ngorongoro Crater, and Kilimanjaro — the ultimate African safari destination.",
    highlights: ["Serengeti Safari", "Ngorongoro Crater", "Zanzibar Beach"],
    imageUrl:
      "https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=600&q=80",
  },
  {
    id: 18,
    name: "Georgia",
    country: "Georgia",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 42.3154,
    lng: 43.3569,
    countryCodes: ["ge"],
    continent: "Europe",
    vibe: "adventurous",
    budget: "budget",
    categories: ["summits", "countryside"],
    hook: "Caucasus peaks and old wine cellars",
    description:
      "Caucasus mountain villages, ancient cave monasteries, legendary wine, and barely any tourists.",
    highlights: ["Kazbegi Mountains", "Vardzia Cave City", "Tbilisi Old Town"],
    imageUrl:
      "/destinations/georgia.jpg",
    photoCredit: {
      author: "Supanut Arunoprayote",
      license: "CC BY 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church_09.23.jpg",
    },
  },
  {
    id: 19,
    name: "Peru",
    country: "Peru",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: -9.19,
    lng: -75.0152,
    countryCodes: ["pe"],
    continent: "South America",
    vibe: "adventurous",
    budget: "mid",
    categories: ["summits"],
    hook: "Inca trails and Andean peaks",
    description:
      "Machu Picchu, the Amazon, the Sacred Valley — ancient civilizations and staggering natural beauty.",
    highlights: ["Machu Picchu", "Sacred Valley", "Amazon Basin"],
    imageUrl:
      "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=600&q=80",
  },
  {
    id: 20,
    name: "Thailand",
    country: "Thailand",
    // Where it is, for "near you" on Explore (sorted in the browser)
    lat: 15.87,
    lng: 100.9925,
    countryCodes: ["th"],
    continent: "Asia",
    vibe: "adventurous",
    budget: "budget",
    categories: ["coastlines", "feasts"],
    hook: "Islands, temples and night markets",
    description:
      "Temples, islands, street food, elephants, and a nightlife that goes till sunrise. Something for everyone.",
    highlights: [
      "Chiang Mai Temples",
      "Phi Phi Islands",
      "Bangkok Street Food",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=600&q=80",
  },
];

module.exports = destinations;
