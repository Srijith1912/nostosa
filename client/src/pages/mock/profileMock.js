// Sample data for the Profile mockups (/mock/profile, dev only). Every person,
// trip and number here is made up; nothing is read from or written to the API.

const uns = (id) => `https://images.unsplash.com/photo-${id}?w=1200&q=80&auto=format&fit=crop`;
const wiki = (path) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}`;

const PHOTOS = {
  kyoto: uns("1493976040374-85c8e12f0c0e"),
  santorini: uns("1570077188670-e3a8d69ac5ff"),
  capeTown: uns("1580060839134-75a5edca2e99"),
  marrakech: uns("1539020140153-e479b8c22e70"),
  cinqueTerre: uns("1516483638261-f4dbaf036963"),
  venice: uns("1523906834658-6e24ef2386f9"),
  iceland: uns("1476610182048-b716b8518aae"),
  banff: wiki("c/c5/Moraine_Lake_17092005.jpg/960px-Moraine_Lake_17092005.jpg"),
  lisbon: wiki("9/9e/Lisbon_in_a_day_-_Tram_28_Alfama_%2839271341600%29.jpg/960px-Lisbon_in_a_day_-_Tram_28_Alfama_%2839271341600%29.jpg"),
  amalfi: wiki("9/9b/Positano_Sunset.JPG/960px-Positano_Sunset.JPG"),
};

export const PERSON = {
  id: "me",
  name: "Sam Rivera",
  home: "Phoenix, USA",
  since: "May 2024",
  bio: "Slow mornings, long walks, too many photos of doors. Usually somewhere with a good bakery and no plan after 3pm.",
  interests: ["Food", "Nature", "Art", "History"],
  voyagers: 42,
  following: 27,
};

// What the person looking at the profile likes (for "You both like…")
export const VIEWER_INTERESTS = ["Food", "Nature", "Nightlife"];

// `ends` decides whether a trip is done (a stamp) or still to come
export const TRIPS = [
  { id: "t1", title: "Four days in Lisbon", place: "Lisbon", country: "Portugal", lat: 38.72, lng: -9.14, starts: "2027-03-13", ends: "2027-03-16", days: 4, photo: PHOTOS.lisbon, color: "amber", shape: "oval", shown: false },
  { id: "t2", title: "Italy, top to toe", place: "Positano", country: "Italy", lat: 40.63, lng: 14.48, starts: "2026-09-04", ends: "2026-09-15", days: 12, photo: PHOTOS.amalfi, color: "coral", shape: "circle", shown: true },
  { id: "t3", title: "Five slow days in Kyoto", place: "Kyoto", country: "Japan", lat: 35.01, lng: 135.77, starts: "2026-04-02", ends: "2026-04-06", days: 5, photo: PHOTOS.kyoto, color: "violet", shape: "gate", shown: true },
  { id: "t4", title: "Banff before the crowds", place: "Banff", country: "Canada", lat: 51.18, lng: -115.57, starts: "2025-09-17", ends: "2025-09-22", days: 6, photo: PHOTOS.banff, color: "teal", shape: "peak", shown: true },
  { id: "t5", title: "Iceland's south coast", place: "Vík", country: "Iceland", lat: 63.42, lng: -19.01, starts: "2025-02-08", ends: "2025-02-13", days: 6, photo: PHOTOS.iceland, color: "sky", shape: "oval", shown: false },
  { id: "t6", title: "A week in Marrakech", place: "Marrakech", country: "Morocco", lat: 31.63, lng: -7.99, starts: "2024-11-01", ends: "2024-11-07", days: 7, photo: PHOTOS.marrakech, color: "blossom", shape: "box", shown: true },
];

export const POSTS = [
  { id: "p1", date: "2026-09-14", place: "Positano, Italy", photos: [PHOTOS.amalfi, PHOTOS.cinqueTerre, PHOTOS.venice], likes: 131, comments: 14, trip: "t2", caption: "Twelve days, four trains, one lost sandal. Positano for the sunset, Venice for getting properly lost." },
  { id: "p2", date: "2026-04-03", place: "Kyoto, Japan", photos: [PHOTOS.kyoto], likes: 48, comments: 6, trip: "t3", caption: "Got to Yasaka at 6:10am and had the whole lane to myself for eleven minutes. Then one very polite cat arrived and took over." },
  { id: "p3", date: "2026-03-20", place: "Kyoto, Japan", photos: [], likes: 12, comments: 9, caption: "Cherry blossom forecast says April 1st. My flight says April 2nd. Nobody talk to me." },
  { id: "p4", date: "2025-09-19", place: "Banff, Canada", photos: [PHOTOS.banff], likes: 87, comments: 11, caption: "Moraine Lake really is that colour. I checked twice." },
  { id: "p5", date: "2025-06-11", place: "Santorini, Greece", photos: [PHOTOS.santorini], likes: 64, comments: 5, caption: "Every photo of this place is a cliché and I took all of them." },
  { id: "p6", date: "2025-02-10", place: "Vík, Iceland", photos: [PHOTOS.iceland], likes: 39, comments: 3, caption: "Wind: 1. Umbrella: 0." },
  { id: "p7", date: "2024-11-03", place: "Marrakech, Morocco", photos: [`${PHOTOS.marrakech}&h=1500`], likes: 52, comments: 8, caption: "Agreed to one mint tea. Left three hours later with a rug and an invitation to a wedding." },
  { id: "p8", date: "2024-08-22", place: "Cape Town, South Africa", photos: [PHOTOS.capeTown], likes: 71, comments: 7, caption: "Walked up, took the cable car down. Knees have filed a complaint." },
];

export const SAVED_IDS = ["p5", "p8"];
export const ARCHIVED_IDS = ["p6"];

export const VOYAGERS = [
  { id: "maya", name: "Maya Rao", home: "Bengaluru, India", following: true },
  { id: "elif", name: "Elif Kaya", home: "Izmir, Türkiye", following: false },
  { id: "leo", name: "Leo Martin", home: "Lyon, France", following: true },
  { id: "hana", name: "Hana Suzuki", home: "Osaka, Japan", following: false },
];

const asDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const isDone = (trip, now) => asDate(trip.ends).getTime() < now;
export const daysUntil = (trip, now) => Math.ceil((asDate(trip.starts).getTime() - now) / 86400000);
export const monthYear = (iso) => asDate(iso).toLocaleDateString("en", { month: "short", year: "numeric" });
export const yearOf = (iso) => iso.slice(0, 4);
export const dayMonth = (iso) => asDate(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
export const countriesSeen = (trips, now) => new Set(trips.filter((t) => isDone(t, now)).map((t) => t.country)).size;

// ---- Round 2 (/mock/profile/v2) ----

export const TEXT_POSTS = [
  { id: "q1", date: "2026-08-30", place: "Phoenix, USA", photos: [], likes: 33, comments: 12, caption: "Packing rule: if it needs ironing, it stays home." },
  { id: "q2", date: "2025-10-02", place: "Banff, Canada", photos: [], likes: 21, comments: 4, caption: "Bear spray is not bug spray. Ask me how I know." },
];

// Where the places that only have posts are
export const POST_PLACES = {
  Santorini: { lat: 36.39, lng: 25.46 },
  "Cape Town": { lat: -33.92, lng: 18.42 },
};

// Where Spin can land: in the real page, the Explore and trending destinations
export const IDEAS = [
  { id: "i1", kind: "idea", name: "Patagonia", country: "Argentina and Chile", hook: "Granite towers and big skies", lat: -50.34, lng: -72.26 },
  { id: "i2", kind: "idea", name: "Queenstown", country: "New Zealand", hook: "Lakes, peaks and a bit of adrenaline", lat: -45.03, lng: 168.66 },
  { id: "i3", kind: "idea", name: "Ubud", country: "Bali, Indonesia", hook: "Rice terraces and slow mornings", lat: -8.51, lng: 115.26 },
  { id: "i4", kind: "idea", name: "Cartagena", country: "Colombia", hook: "Colour, heat and the Caribbean", lat: 10.39, lng: -75.48 },
  { id: "i5", kind: "idea", name: "Cusco", country: "Peru", hook: "The way up to Machu Picchu", lat: -13.53, lng: -71.97 },
  { id: "i6", kind: "idea", name: "Hoi An", country: "Vietnam", hook: "Lantern streets by the river", lat: 15.88, lng: 108.33 },
  { id: "i7", kind: "idea", name: "Tbilisi", country: "Georgia", hook: "Wine, baths and wooden balconies", lat: 41.72, lng: 44.79 },
  { id: "i8", kind: "idea", name: "Serengeti", country: "Tanzania", hook: "The great migration", lat: -2.33, lng: 34.83 },
  { id: "i9", kind: "idea", name: "Prague", country: "Czechia", hook: "Spires, bridges and late trams", lat: 50.08, lng: 14.44 },
  { id: "i10", kind: "idea", name: "Oaxaca", country: "Mexico", hook: "Markets, mole and mezcal", lat: 17.07, lng: -96.73 },
  { id: "i11", kind: "idea", name: "Petra", country: "Jordan", hook: "A city cut into rose-red rock", lat: 30.33, lng: 35.44 },
  { id: "i12", kind: "idea", name: "Luang Prabang", country: "Laos", hook: "Temples where two rivers meet", lat: 19.89, lng: 102.14 },
  { id: "i13", kind: "idea", name: "Lofoten", country: "Norway", hook: "Red cabins under sharp peaks", lat: 68.15, lng: 13.6 },
  { id: "i14", kind: "idea", name: "Zanzibar", country: "Tanzania", hook: "Spice, dhows and white sand", lat: -6.16, lng: 39.2 },
  { id: "i15", kind: "idea", name: "Jaipur", country: "India", hook: "Pink walls and hilltop forts", lat: 26.91, lng: 75.79 },
  { id: "i16", kind: "idea", name: "Dubrovnik", country: "Croatia", hook: "Walk the walls above the Adriatic", lat: 42.65, lng: 18.09 },
  { id: "i17", kind: "idea", name: "Galápagos", country: "Ecuador", hook: "Animals that aren't afraid of you", lat: -0.74, lng: -90.31 },
  { id: "i18", kind: "idea", name: "Quebec City", country: "Canada", hook: "Cobbles, snow and good bread", lat: 46.81, lng: -71.21 },
  { id: "i19", kind: "idea", name: "Havana", country: "Cuba", hook: "Old cars and loud music", lat: 23.11, lng: -82.37 },
  { id: "i20", kind: "idea", name: "Edinburgh", country: "Scotland", hook: "Castles, closes and rain worth it", lat: 55.95, lng: -3.19 },
  { id: "i21", kind: "idea", name: "Cappadocia", country: "Türkiye", hook: "Balloons over stone chimneys", lat: 38.64, lng: 34.83 },
  { id: "i22", kind: "idea", name: "Jeju", country: "South Korea", hook: "A volcano, waterfalls and tangerines", lat: 33.38, lng: 126.55 },
  { id: "i23", kind: "idea", name: "Tasmania", country: "Australia", hook: "Wild coast at the end of the map", lat: -42, lng: 146.6 },
  { id: "i24", kind: "idea", name: "Kotor", country: "Montenegro", hook: "A fjord, nearly, with stone towns", lat: 42.42, lng: 18.77 },
];

export const COMMENTS = [
  { id: "maya", name: "Maya Rao", text: "The cat is the real local guide." },
  { id: "hana", name: "Hana Suzuki", text: "Try the tofu place two doors down, it opens at 8!" },
  { id: "leo", name: "Leo Martin", text: "Saving this for spring." },
];
