const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A photo in a group trip's album. Only people who can open the trip see it.
//   user     who took it (credited, and the only one who can post it to the Feed)
//   addedBy  who put it in the album (the same person, or someone adding a
//            photo from the group's chat)
//   day      the trip's day it belongs to, 0-based, or null ("Not on a day")
//   takenOn  the date the photo was taken (YYYY-MM-DD), when known
//   message  the chat message it came from, if any
const tripPhotoSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    addedBy: { type: ObjectId, ref: "User", required: true },
    url: { type: String, required: true, maxlength: 500 },
    day: { type: Number, default: null },
    takenOn: { type: String, default: "" },
    message: { type: ObjectId, ref: "GroupMessage", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

tripPhotoSchema.index({ trip: 1, url: 1 }, { unique: true });
tripPhotoSchema.index({ trip: 1, createdAt: 1 });
tripPhotoSchema.index({ user: 1 });

module.exports = mongoose.model("TripPhoto", tripPhotoSchema);
