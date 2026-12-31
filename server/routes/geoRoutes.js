const express = require("express");
const router = express.Router();
const { getPins, suggestPlaces, getSpots, getCountry } = require("../controllers/geoController");
const protect = require("../middleware/authMiddleware");

router.get("/suggest", suggestPlaces);
router.post("/pins", protect, getPins);
router.post("/spots", protect, getSpots);
router.get("/country", getCountry);

module.exports = router;
