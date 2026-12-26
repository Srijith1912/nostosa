const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A shared packing item on a group trip ("Tent", "Power adapter"): the whole
// group sees it, and one person can say they'll bring it (claimedBy). Each
// person's own packing list and ticks stay in their browser, as before.
const packItemSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true },
    text: { type: String, required: true, trim: true, maxlength: 80 },
    addedBy: { type: ObjectId, ref: "User", required: true },
    claimedBy: { type: ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);

packItemSchema.index({ trip: 1, createdAt: 1 });

module.exports = mongoose.model("PackItem", packItemSchema);
