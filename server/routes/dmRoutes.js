const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const dm = require("../controllers/dmController");

// Direct messages (controllers/dmController.js). The chat itself is
// /api/groups/:id/messages, the same as a group's.
router.post("/", protect, dm.startChat);
router.post("/:id/accept", protect, dm.accept);
router.delete("/:id", protect, dm.decline);

module.exports = router;
