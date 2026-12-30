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
  makePackingList,
  makeStopTips,
  previewStopTips,
  suggestDestination,
  setSharing,
  setOnProfile,
  getSharedTrip,
  sharedPins,
  sharedWeather,
  getTripPlaces,
  previewPlaces,
  sharedPlaces,
} = require("../controllers/tripController");
const protect = require("../middleware/authMiddleware");
const tripGroup = require("../controllers/tripGroupController");
const extras = require("../controllers/tripExtrasController");

router.post("/generate", protect, generateTrip);
router.post("/save", protect, saveTrip);
router.post("/refine", protect, refineItinerary);
router.post("/suggest-destination", protect, suggestDestination);
router.post("/places/preview", protect, previewPlaces);
router.post("/stop-tips/preview", protect, previewStopTips);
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
// Shared packing and the album (group trips, step 5)
router.post("/:id/packing-list", protect, makePackingList);
router.post("/:id/stop-tips", protect, makeStopTips);
router.get("/:id/packing", protect, extras.listPacking);
router.post("/:id/packing", protect, extras.addPackItem);
router.post("/:id/packing/:pid/claim", protect, extras.claimPackItem);
router.delete("/:id/packing/:pid/claim", protect, extras.unclaimPackItem);
router.delete("/:id/packing/:pid", protect, extras.removePackItem);
router.get("/:id/photos", protect, extras.listAlbum);
router.post("/:id/photos", protect, extras.addAlbumPhotos);
router.post("/:id/photos/from-chat", protect, extras.addChatPhoto);
router.patch("/:id/photos/:pid", protect, extras.moveAlbumPhoto);
router.delete("/:id/photos/:pid", protect, extras.removeAlbumPhoto);
router.get("/:id", protect, getTripById);
router.delete("/:id", protect, deleteTrip);
router.put("/:id", protect, updateTrip);

module.exports = router;
