const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A cost on a group trip (roadmap 5, step 4). Amounts are whole minor units
// (cents). amount is in the cost's own currency; home is the same in the
// trip's home currency, at the ECB rate saved with it (rate, rateDate).
// people: who's in it, each with what they owe in the home currency (owe),
// and how it was split: shares (share) or exact amounts (exact, in the cost's
// currency). Nobody's balance changes when a rate moves later.
const personSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    share: { type: Number, default: null },
    exact: { type: Number, default: null },
    owe: { type: Number, required: true },
  },
  { _id: false },
);

const costSchema = new mongoose.Schema(
  {
    group: { type: ObjectId, ref: "Group", required: true },
    trip: { type: ObjectId, ref: "Trip", required: true },
    addedBy: { type: ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    homeCurrency: { type: String, required: true },
    rate: { type: Number, required: true },
    rateDate: { type: String, default: "" },
    home: { type: Number, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    paidBy: { type: ObjectId, ref: "User", required: true },
    mode: { type: String, enum: ["shares", "exact"], default: "shares" },
    people: [personSchema],
  },
  { timestamps: true, versionKey: false },
);

costSchema.index({ group: 1, trip: 1, date: -1 });

module.exports = mongoose.model("Cost", costSchema);
