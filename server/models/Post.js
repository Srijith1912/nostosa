const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true },
);

const postSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    caption: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    destinationTag: {
      type: String,
      trim: true,
      default: "",
    },
    // The first photo. Kept alongside `images` for places that show just one.
    imageUrl: {
      type: String,
      default: "",
    },
    // All the photos, in order. Empty on posts from before Dec 2026.
    images: {
      type: [String],
      default: [],
    },
    // The colour of the post's box, a label colour name. "" is the plain one.
    color: {
      type: String,
      default: "",
    },
    // A trip the author attached; shown while its public link is on.
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    comments: [commentSchema],
    isArchived: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
      default: null,
    },
    // Hidden from everyone but its author after 3 reports, until the admin
    // keeps it (back to null) or removes it (removedAt)
    hiddenAt: {
      type: Date,
      default: null,
    },
    // Removed by the admin: shown to nobody
    removedAt: {
      type: Date,
      default: null,
    },
    // A post that disappears: the author picks how long (at most 30 days).
    // Mongo's TTL index deletes it about a minute after this; the feed
    // queries leave it out from this moment. The timer keeps running while
    // it's archived. Its photo files stay on Cloudinary, as with deleted posts.
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

postSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Post", postSchema);
