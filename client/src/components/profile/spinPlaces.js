// Where the globe's Spin can land. `plan` is what the Planner is given, when
// it isn't "name, country".
const PLACES = [
  { name: "Patagonia", country: "Argentina and Chile", hook: "Granite towers and big skies", lat: -50.34, lng: -72.26, plan: "Patagonia" },
  { name: "Queenstown", country: "New Zealand", hook: "Lakes, peaks and a bit of adrenaline", lat: -45.03, lng: 168.66 },
  { name: "Ubud", country: "Bali, Indonesia", hook: "Rice terraces and slow mornings", lat: -8.51, lng: 115.26 },
  { name: "Cartagena", country: "Colombia", hook: "Colour, heat and the Caribbean", lat: 10.39, lng: -75.48 },
  { name: "Cusco", country: "Peru", hook: "The way up to Machu Picchu", lat: -13.53, lng: -71.97 },
  { name: "Hoi An", country: "Vietnam", hook: "Lantern streets by the river", lat: 15.88, lng: 108.33 },
  { name: "Tbilisi", country: "Georgia", hook: "Wine, baths and wooden balconies", lat: 41.72, lng: 44.79 },
  { name: "Serengeti", country: "Tanzania", hook: "The great migration", lat: -2.33, lng: 34.83 },
  { name: "Prague", country: "Czechia", hook: "Spires, bridges and late trams", lat: 50.08, lng: 14.44 },
  { name: "Oaxaca", country: "Mexico", hook: "Markets, mole and mezcal", lat: 17.07, lng: -96.73 },
  { name: "Petra", country: "Jordan", hook: "A city cut into rose-red rock", lat: 30.33, lng: 35.44 },
  { name: "Luang Prabang", country: "Laos", hook: "Temples where two rivers meet", lat: 19.89, lng: 102.14 },
  { name: "Lofoten", country: "Norway", hook: "Red cabins under sharp peaks", lat: 68.15, lng: 13.6 },
  { name: "Zanzibar", country: "Tanzania", hook: "Spice, dhows and white sand", lat: -6.16, lng: 39.2 },
  { name: "Jaipur", country: "India", hook: "Pink walls and hilltop forts", lat: 26.91, lng: 75.79 },
  { name: "Dubrovnik", country: "Croatia", hook: "Walk the walls above the Adriatic", lat: 42.65, lng: 18.09 },
  { name: "Galápagos", country: "Ecuador", hook: "Animals that aren't afraid of you", lat: -0.74, lng: -90.31 },
  { name: "Quebec City", country: "Canada", hook: "Cobbles, snow and good bread", lat: 46.81, lng: -71.21 },
  { name: "Havana", country: "Cuba", hook: "Old cars and loud music", lat: 23.11, lng: -82.37 },
  { name: "Edinburgh", country: "Scotland", hook: "Castles, closes and rain worth it", lat: 55.95, lng: -3.19 },
  { name: "Cappadocia", country: "Türkiye", hook: "Balloons over stone chimneys", lat: 38.64, lng: 34.83 },
  { name: "Jeju", country: "South Korea", hook: "A volcano, waterfalls and tangerines", lat: 33.38, lng: 126.55 },
  { name: "Tasmania", country: "Australia", hook: "Wild coast at the end of the map", lat: -42, lng: 146.6 },
  { name: "Kotor", country: "Montenegro", hook: "A fjord, nearly, with stone towns", lat: 42.42, lng: 18.77 },
];

export const SPIN_PLACES = PLACES.map((p) => ({ ...p, id: `spin-${p.name}`, kind: "idea", query: p.plan || `${p.name}, ${p.country}` }));
