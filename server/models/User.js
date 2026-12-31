const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    // The @tag people find and invite you by (utils/usernames.js). Lower-case,
    // changeable; every account gets one when it's made or at start-up.
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      // Optional so OAuth users (Google) can exist without a local password.
      required: false,
    },
    googleId: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
      default: "",
    },
    homeCountry: {
      type: String,
      default: "",
    },
    travelInterests: {
      type: [String],
      default: [],
    },
    profilePicture: {
      type: String,
      default: "",
    },
    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    savedPosts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Post",
      },
    ],
    // People this person blocked (utils/safety.js): neither side sees the
    // other's posts, comments or chat messages, follows or invites.
    blocked: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
      index: true,
    },
    // A private profile: posts, trips and the passport show only to followers,
    // and following needs a yes (followRequests holds who's waiting). People
    // already following stay when it's switched on.
    isPrivate: {
      type: Boolean,
      default: false,
      index: true,
    },
    followRequests: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    // Banned by the admin from the Reports page: can't log in, and their
    // posts no longer show
    bannedAt: {
      type: Date,
      default: null,
    },
    // Login tokens from before this time no longer work (a password reset
    // logs out every device). See middleware/authMiddleware.js.
    sessionsFrom: {
      type: Date,
      default: null,
    },
    // A password reset link: only a hash of its secret is kept, never the link
    resetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetTokenExpires: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
