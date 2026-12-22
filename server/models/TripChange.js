const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// One saved change to a group trip, for its "What changed" list. lines are
// short sentences made by utils/tripChanges.js ("Added Belém Tower to day 2").
// approvedBy is set when a leader accepted someone's suggestion.
const tripChangeSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true, index: true },
    user: { type: ObjectId, ref: "User", default: null },
    approvedBy: { type: ObjectId, ref: "User", default: null },
    lines: { type: [String], default: [] },
    at: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 365 },
  },
  { versionKey: false },
);

module.exports = mongoose.model("TripChange", tripChangeSchema);
