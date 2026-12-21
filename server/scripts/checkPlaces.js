// Accuracy check for place info (utils/placeInfo.js).
//
//   cd server && node scripts/checkPlaces.js            # all cases (~3 minutes)
//   cd server && node scripts/checkPlaces.js Lisbon     # only destinations matching "Lisbon"
//
// Looks up well-known places the way a trip would name them and compares the
// result with the Wikipedia article each one should match (the right Wikidata
// id is read from that article, so nothing here is typed in by hand). Traps
// are activities that aren't one place, or names that lead to the wrong one;
// they must never come back verified as that wrong place.
//
// The goal is zero wrong. A miss shows no info, which is fine; a wrong match
// shows another place's hours, which isn't. Uses the live sources (Wikipedia,
// Wikidata, OpenStreetMap), not the database. Run it after changing the lookup.

const { lookupDestination, placeWords, rangeKm, tokens, USER_AGENT } = require("../utils/geo");
const { lookupPlaceInfo } = require("../utils/placeInfo");

// [place as a trip names it, destination, the article it should match]
const CASES = [
  ["Colosseum", "Rome, Italy", "Colosseum"],
  ["Trevi Fountain", "Rome, Italy", "Trevi Fountain"],
  ["Pantheon", "Rome, Italy", "Pantheon, Rome"],
  ["Vatican Museums", "Rome, Italy", "Vatican Museums"],
  ["Borghese Gallery", "Rome, Italy", "Galleria Borghese"],
  ["Uffizi Gallery", "Florence, Italy", "Uffizi"],
  ["Ponte Vecchio", "Florence, Italy", "Ponte Vecchio"],
  ["Florence Cathedral", "Florence, Italy", "Florence Cathedral"],
  ["Louvre Museum", "Paris, France", "Louvre"],
  ["Eiffel Tower", "Paris, France", "Eiffel Tower"],
  ["Musée d'Orsay", "Paris, France", "Musée d'Orsay"],
  ["Sainte-Chapelle", "Paris, France", "Sainte-Chapelle"],
  ["Castelo de São Jorge", "Lisbon, Portugal", "São Jorge Castle"],
  ["Belém Tower", "Lisbon, Portugal", "Belém Tower"],
  ["Jerónimos Monastery", "Lisbon, Portugal", "Jerónimos Monastery"],
  ["National Tile Museum", "Lisbon, Portugal", "National Museum of the Azulejo"],
  ["Time Out Market", "Lisbon, Portugal", "Time Out Market Lisboa"],
  ["Sagrada Familia", "Barcelona, Spain", "Sagrada Família"],
  ["Park Güell", "Barcelona, Spain", "Park Güell"],
  ["Casa Batlló", "Barcelona, Spain", "Casa Batlló"],
  ["La Boqueria", "Barcelona, Spain", "La Boqueria"],
  ["British Museum", "London, United Kingdom", "British Museum"],
  ["Tower of London", "London, United Kingdom", "Tower of London"],
  ["Borough Market", "London, United Kingdom", "Borough Market"],
  ["Tate Modern", "London, United Kingdom", "Tate Modern"],
  ["Westminster Abbey", "London, United Kingdom", "Westminster Abbey"],
  ["Central Park", "New York, USA", "Central Park"],
  ["Metropolitan Museum of Art", "New York, USA", "Metropolitan Museum of Art"],
  ["Statue of Liberty", "New York, USA", "Statue of Liberty"],
  ["The High Line", "New York, USA", "High Line"],
  ["Brooklyn Bridge", "New York, USA", "Brooklyn Bridge"],
  ["Senso-ji Temple", "Tokyo, Japan", "Sensō-ji"],
  ["Meiji Shrine", "Tokyo, Japan", "Meiji Shrine"],
  ["Tokyo Skytree", "Tokyo, Japan", "Tokyo Skytree"],
  ["Shinjuku Gyoen", "Tokyo, Japan", "Shinjuku Gyoen"],
  ["Fushimi Inari Shrine", "Kyoto, Japan", "Fushimi Inari-taisha"],
  ["Kinkaku-ji", "Kyoto, Japan", "Kinkaku-ji"],
  ["Nishiki Market", "Kyoto, Japan", "Nishiki Market"],
  ["Kiyomizu-dera", "Kyoto, Japan", "Kiyomizu-dera"],
  ["Hagia Sophia", "Istanbul, Turkey", "Hagia Sophia"],
  ["Topkapi Palace", "Istanbul, Turkey", "Topkapı Palace"],
  ["Grand Bazaar", "Istanbul, Turkey", "Grand Bazaar, Istanbul"],
  ["Blue Mosque", "Istanbul, Turkey", "Blue Mosque, Istanbul"],
  ["Charles Bridge", "Prague, Czechia", "Charles Bridge"],
  ["Prague Castle", "Prague, Czechia", "Prague Castle"],
  ["Astronomical Clock", "Prague, Czechia", "Prague astronomical clock"],
  ["Rijksmuseum", "Amsterdam, Netherlands", "Rijksmuseum"],
  ["Anne Frank House", "Amsterdam, Netherlands", "Anne Frank House"],
  ["Van Gogh Museum", "Amsterdam, Netherlands", "Van Gogh Museum"],
  ["Grand Palace", "Bangkok, Thailand", "Grand Palace"],
  ["Wat Arun", "Bangkok, Thailand", "Wat Arun"],
  ["Wat Pho", "Bangkok, Thailand", "Wat Pho"],
  ["Frida Kahlo Museum", "Mexico City, Mexico", "Frida Kahlo Museum"],
  ["National Museum of Anthropology", "Mexico City, Mexico", "National Museum of Anthropology (Mexico)"],
  ["Chapultepec Castle", "Mexico City, Mexico", "Chapultepec Castle"],
  ["Hallgrímskirkja", "Reykjavik, Iceland", "Hallgrímskirkja"],
  ["Blue Lagoon", "Iceland", "Blue Lagoon (geothermal spa)"],
  ["Table Mountain", "Cape Town, South Africa", "Table Mountain"],
  ["Kirstenbosch Gardens", "Cape Town, South Africa", "Kirstenbosch National Botanical Garden"],
  ["Sydney Opera House", "Sydney, Australia", "Sydney Opera House"],
  ["Bondi Beach", "Sydney, Australia", "Bondi Beach"],
];

// [place, destination, an article it must NOT be verified as, or null for
// "not one place: must not be verified as anything"]
const TRAPS = [
  ["Fado dinner in Alfama", "Lisbon, Portugal", null],
  ["Sunset walk along the river", "Lisbon, Portugal", null],
  ["Lunch at a local trattoria", "Rome, Italy", null],
  ["Rooftop bar in Shinjuku", "Tokyo, Japan", null],
  ["Tsukiji Outer Market", "Tokyo, Japan", "Tsukiji fish market"],
  ["Belém Tower", "Lisbon, Portugal", "Belém (Lisbon)"],
];

async function qidOf(title) {
  const qs = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", titles: title, redirects: "1", prop: "pageprops", ppprop: "wikibase_item",
  });
  const res = await fetch(`https://en.wikipedia.org/w/api.php?${qs}`, { headers: { "User-Agent": USER_AGENT } });
  const page = (await res.json()).query?.pages?.[0];
  return page?.pageprops?.wikibase_item || null;
}

const dests = new Map();
async function destFor(destination) {
  if (!dests.has(destination)) {
    const d = await lookupDestination(destination);
    dests.set(destination, d.found ? { ...d, rangeKm: rangeKm(d) } : null);
  }
  return dests.get(destination);
}

async function run(place, destination) {
  const dest = await destFor(destination);
  if (!dest) return { error: "destination not found" };
  try {
    return await lookupPlaceInfo(place, destination, placeWords(place, new Set(tokens(destination))), dest);
  } catch (error) {
    return { error: error.message };
  }
}

const pad = (s, n) => String(s).slice(0, n).padEnd(n);

async function main() {
  const only = (process.argv[2] || "").toLowerCase();
  const pick = (list) => list.filter(([, d]) => d.toLowerCase().includes(only));
  const tally = { right: 0, wrong: 0, missed: 0, errors: 0, verified: 0, hours: 0, photos: 0 };
  const problems = [];

  for (const [place, destination, title] of pick(CASES)) {
    const [want, got] = await Promise.all([qidOf(title), run(place, destination)]);
    let verdict;
    if (got.error) {
      verdict = "ERROR";
      tally.errors++;
    } else if (!got.found || !got.qid) {
      verdict = "missed";
      tally.missed++;
    } else if (got.qid === want) {
      verdict = "right";
      tally.right++;
    } else {
      verdict = "WRONG";
      tally.wrong++;
    }
    if (got.status === "verified" && got.qid === want) tally.verified++;
    if (got.openingHours) tally.hours++;
    if (got.photo) tally.photos++;
    const line = `${pad(verdict, 7)} ${pad(place, 26)} ${pad(destination.split(",")[0], 13)} ${pad(got.status || "-", 9)} ${pad(got.kind || "-", 16)} hours:${got.openingHours ? "y" : "-"} photo:${got.photo ? "y" : "-"}  ${got.error || got.name || ""}${verdict === "WRONG" ? ` (wanted ${title})` : ""}`;
    console.log(line);
    if (verdict !== "right") problems.push(line);
  }

  for (const [place, destination, badTitle] of pick(TRAPS)) {
    const got = await run(place, destination);
    const bad = badTitle ? await qidOf(badTitle) : null;
    const fell = badTitle ? got.qid && got.qid === bad : got.status === "verified";
    const line = `${pad(fell ? "TRAPPED" : "trap ok", 7)} ${pad(place, 26)} ${pad(destination.split(",")[0], 13)} ${pad(got.status || "-", 9)} ${got.error || got.name || "nothing found"}`;
    console.log(line);
    if (fell) {
      tally.wrong++;
      problems.push(line);
    }
  }

  const n = pick(CASES).length;
  console.log(
    `\n${tally.right}/${n} right, ${tally.wrong} wrong, ${tally.missed} missed, ${tally.errors} errors · ` +
      `${tally.verified} verified, ${tally.hours} with hours, ${tally.photos} with a photo`,
  );
  if (problems.length) console.log(`\nTo look at:\n${problems.join("\n")}`);
  process.exit(tally.wrong ? 1 : 0);
}

main();
