const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const n = require("../controllers/notificationController");

router.get("/", protect, n.list);
router.get("/count", protect, n.unreadCount);
router.post("/read", protect, n.markRead);

module.exports = router;
