const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A member's edit to a group trip, waiting for a leader (groups with
// editMode "anyone"). It keeps the whole plan as they saved it, and the trip
// version it started from: a leader can only accept it if the trip hasn't
// changed since, so nobody's newer work is overwritten.
const tripSuggestionSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true, index: true },
    by: { type: ObjectId, ref: "User", required: true },
    baseVersion: { type: Number, required: true },
    generatedItinerary: { type: mongoose.Schema.Types.Mixed, default: null },
    title: { type: String, default: null },
    startDate: { type: Date, default: null },
    changesStart: { type: Boolean, default: false },
    lines: { type: [String], default: [] },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

module.exports = mongoose.model("TripSuggestion", tripSuggestionSchema);
