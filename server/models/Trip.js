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
  },
  { timestamps: true },
);

module.exports = mongoose.model("Trip", tripSchema);
