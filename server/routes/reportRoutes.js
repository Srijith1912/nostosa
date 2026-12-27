const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const { createReport, listReports, decide } = require("../controllers/reportController");

router.post("/", protect, createReport);
router.get("/", protect, listReports);
router.post("/decide", protect, decide);

module.exports = router;
