const mongoose = require("mongoose");

// What we know about one place on a trip ("Belém Tower" in "Lisbon, Portugal"),
// looked up once for every user from Wikipedia and OpenStreetMap (see
// utils/placeInfo.js). Places change (hours, websites), so a found place is
// looked up again after 30 days; a miss is retried after a week. The TTL index
// on `expiresAt` removes old entries, and the next request refreshes them.
const placeInfoSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // "place:<name>|<destination>"
    found: { type: Boolean, required: true },
    // "verified": Wikipedia and OpenStreetMap point to the same Wikidata item
    // in the same spot. "partial": only one source could be matched.
    status: { type: String, enum: ["verified", "partial"] },
    name: String,
    kind: String, // "Museum", "Castle", "Food hall"…
    about: String, // the first sentences of the Wikipedia article
    lat: Number,
    lng: Number,
    qid: String, // Wikidata id, e.g. "Q10285"
    wikiTitle: String,
    osmType: String, // "node" | "way" | "relation"
    osmId: Number,
    openingHours: String, // OpenStreetMap's opening_hours value, as written
    countryCode: String, // for public holidays in the hours
    outdoor: Boolean, // a park, viewpoint or beach: no hours expected
    fee: String, // "yes" | "no"
    wheelchair: String, // "yes" | "limited" | "no"
    website: String,
    address: String,
    photo: {
      url: String,
      credit: String, // "Jane Doe · CC BY-SA 4.0"
      page: String, // the file's page, where the full credit and licence are
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

placeInfoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PlaceInfo", placeInfoSchema);
