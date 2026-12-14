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
  },
  { timestamps: true },
);

module.exports = mongoose.model("Trip", tripSchema);
