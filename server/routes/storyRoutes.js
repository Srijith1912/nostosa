const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const s = require("../controllers/storyController");

// Stories (controllers/storyController.js)
router.get("/", protect, s.storyRow);
router.post("/", protect, s.addStory);
router.post("/:id/view", protect, s.viewStory);
router.get("/:id/viewers", protect, s.viewers);
router.post("/:id/reply", protect, s.replyToStory);
router.delete("/:id", protect, s.deleteStory);

module.exports = router;
