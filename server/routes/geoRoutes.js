const express = require("express");
const router = express.Router();
const { getPins, suggestPlaces } = require("../controllers/geoController");
const protect = require("../middleware/authMiddleware");

router.get("/suggest", suggestPlaces);
router.post("/pins", protect, getPins);

module.exports = router;
