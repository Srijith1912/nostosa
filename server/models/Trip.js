const crypto = require("crypto");
const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      default: "My Trip",
    },
    destination: {
      type: String,
      required: true,
    },
    budget: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    interests: {
      type: [String],
      default: [],
    },
    travelStyle: {
      type: String,
      default: "balanced",
    },
    // Who is going: solo | couple | friends | family ("" = not given)
    travellers: {
      type: String,
      enum: ["", "solo", "couple", "friends", "family"],
      default: "",
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    generatedItinerary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    // The traveller's own notes (free text)
    notes: {
      type: String,
      default: "",
      maxlength: 5000,
    },
    // Set while "anyone with the link can view" is on (the link is /t/<shareId>);
    // removed to turn sharing off, which kills the old link. Sparse, so trips
    // without one don't collide on the unique index.
    shareId: {
      type: String,
      index: { unique: true, sparse: true },
    },
    // The owner chose to show this trip on their profile. Others only see it
    // there once it's over (utils/trips.js). Needs the public link, so turning
    // this on turns that on, and turning the link off turns this off.
    showOnProfile: {
      type: Boolean,
      default: false,
    },
    // People in the trip's group who show it on their own profile. Each
    // switch works only while the maker's public link is on, and counts only
    // while that person is still in the trip's group (checked when a profile
    // is read). Turning the link off empties it.
    shownBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    // The group this trip is linked to (at most one). The trip still belongs
    // to its maker (userId); the group's people can open it, and edit it as
    // the group's editMode says. Unlinking just clears this.
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
      index: true,
    },
    // Goes up by one with every saved change to the plan, so two people saving
    // at once can't overwrite each other (a save names the version it began from)
    version: {
      type: Number,
      default: 0,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // The currency a group trip's costs add up in ("" until the first cost,
    // which sets it; it can change only while there are no costs)
    homeCurrency: {
      type: String,
      default: "",
    },
    // A line for each stop with no place info (made by the AI once, kept):
    // key "<day from 0>|<title, lower case>", a tip or fact, and for a meal or
    // free time a question to ask the AI
    stopTips: {
      type: [{ key: String, tip: String, ask: String, _id: false }],
      default: [],
    },
  },
  { timestamps: true },
);

// Turn the public link on. Keeps the existing link if there is one; a new id is
// 12 random bytes, so 16 characters that can't be guessed.
tripSchema.methods.enableSharing = function enableSharing() {
  if (!this.shareId) this.shareId = crypto.randomBytes(12).toString("base64url");
};

module.exports = mongoose.model("Trip", tripSchema);
