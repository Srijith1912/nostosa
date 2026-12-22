const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// Someone's own notes on a group trip they didn't make (the maker's notes
// stay on the trip itself). Only that person ever sees them.
const tripNoteSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    text: { type: String, default: "", maxlength: 5000 },
  },
  { timestamps: true, versionKey: false },
);

tripNoteSchema.index({ trip: 1, user: 1 }, { unique: true });
tripNoteSchema.index({ user: 1 });

module.exports = mongoose.model("TripNote", tripNoteSchema);
