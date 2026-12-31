const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// Share my location (roadmap 6): where someone is right now, for one group.
// Only the latest point is kept. It's sent while the app is open on their
// device, so it goes by itself 15 minutes after the last update (expireAt, a
// TTL index), at the time they picked (until, at most 8 hours; null is "until
// I stop"), or when they press Stop.
const liveLocationSchema = new mongoose.Schema(
  {
    group: { type: ObjectId, ref: "Group", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracy: { type: Number, default: null }, // metres, as the device says
    at: { type: Date, default: Date.now }, // when the point was taken
    until: { type: Date, default: null },
    expireAt: { type: Date, required: true },
  },
  { timestamps: true },
);

liveLocationSchema.index({ group: 1, user: 1 }, { unique: true });
liveLocationSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("LiveLocation", liveLocationSchema);
