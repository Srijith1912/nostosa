const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// "Mark paid": someone paid someone back, outside Nostosa (no money moves
// here). trip is set when it was marked on one trip's costs, null when it
// was marked on all the group's trips together. amount: minor units of currency.
const paymentSchema = new mongoose.Schema(
  {
    group: { type: ObjectId, ref: "Group", required: true },
    trip: { type: ObjectId, ref: "Trip", default: null },
    from: { type: ObjectId, ref: "User", required: true },
    to: { type: ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    markedBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

paymentSchema.index({ group: 1, trip: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
