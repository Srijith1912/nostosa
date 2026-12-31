const express = require("express");
const router = express.Router();
const { getDestinations, getTrending, getNear } = require("../controllers/exploreController");

router.get("/", getDestinations);
router.get("/trending", getTrending);
router.get("/near", getNear);

module.exports = router;
