const express = require("express");
const router = express.Router();
const {
  getUserProfile,
  getUserTrips,
  toggleFollow,
  getFollowers,
  getFollowing,
  getFollowingFeed,
  getSuggestedUsers,
  searchUsers,
  checkUsername,
  blockUser,
  unblockUser,
  getBlocked,
  setPrivacy,
  getFollowRequests,
  answerFollowRequest,
  removeFollower,
} = require("../controllers/userController");
const protect = require("../middleware/authMiddleware");

// Static path before "/:id" so "me" isn't treated as a user id.
router.get("/me/feed", protect, getFollowingFeed);
router.get("/me/blocked", protect, getBlocked);
router.put("/me/privacy", protect, setPrivacy);
router.get("/me/requests", protect, getFollowRequests);
router.post("/me/requests/:id", protect, answerFollowRequest);
router.delete("/me/followers/:id", protect, removeFollower);
router.get("/me/suggested", protect, getSuggestedUsers);
router.get("/search", protect, searchUsers);
router.get("/username-check", protect, checkUsername);

router.get("/:id", protect, getUserProfile);
router.get("/:id/trips", protect, getUserTrips);
router.post("/:id/follow", protect, toggleFollow);
router.post("/:id/block", protect, blockUser);
router.delete("/:id/block", protect, unblockUser);
router.get("/:id/followers", protect, getFollowers);
router.get("/:id/following", protect, getFollowing);

module.exports = router;
