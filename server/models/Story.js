const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// Stories (roadmap 6): one photo with a few words, seen by the people who
// follow its author, gone after 24 hours (expiresAt, a TTL index). Only the
// author sees who viewed it. Replies go to a direct chat
// (controllers/storyController.js). The photo file stays on Cloudinary.
const storySchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true, index: true },
    photo: { type: String, required: true },
    caption: { type: String, trim: true, maxlength: 200, default: "" },
    views: [
      {
        user: { type: ObjectId, ref: "User", required: true },
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Story", storySchema);
