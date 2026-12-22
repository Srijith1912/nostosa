const express = require("express");
const router = express.Router();
const {
  generateTrip,
  saveTrip,
  getTrips,
  getTripById,
  deleteTrip,
  updateTrip,
  refineItinerary,
  suggestDestination,
  setSharing,
  setOnProfile,
  getSharedTrip,
  sharedPins,
  sharedWeather,
  getTripPlaces,
  sharedPlaces,
} = require("../controllers/tripController");
const protect = require("../middleware/authMiddleware");
const tripGroup = require("../controllers/tripGroupController");

router.post("/generate", protect, generateTrip);
router.post("/save", protect, saveTrip);
router.post("/refine", protect, refineItinerary);
router.post("/suggest-destination", protect, suggestDestination);
// Public, read-only views of a shared trip (before the /:id routes)
router.get("/shared/:shareId", getSharedTrip);
router.get("/shared/:shareId/pins", sharedPins);
router.get("/shared/:shareId/weather", sharedWeather);
router.get("/shared/:shareId/places", sharedPlaces);
router.put("/:id/share", protect, setSharing);
router.put("/:id/profile", protect, setOnProfile);
router.get("/", protect, getTrips);
router.get("/:id/changes", protect, tripGroup.listChanges);
router.get("/:id/suggestions", protect, tripGroup.listSuggestions);
router.post("/:id/suggestions", protect, tripGroup.suggest);
router.post("/:id/suggestions/:sid", protect, tripGroup.decideSuggestion);
router.delete("/:id/suggestions/:sid", protect, tripGroup.withdrawSuggestion);
router.get("/:id/places", protect, getTripPlaces);
router.get("/:id", protect, getTripById);
router.delete("/:id", protect, deleteTrip);
router.put("/:id", protect, updateTrip);

module.exports = router;
