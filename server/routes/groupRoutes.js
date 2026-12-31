const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const g = require("../controllers/groupController");
const chat = require("../controllers/chatController");
const costs = require("../controllers/costController");
const loc = require("../controllers/locationController");
const Group = require("../models/Group");

// Direct chats (kind "direct") are groups underneath, but only their page and
// chat work through these routes: everything else answers as if there were no
// such group
const groupOnly = async (req, res, next) => {
  try {
    const g = require("mongoose").isValidObjectId(req.params.id) ? await Group.findById(req.params.id).select("kind").lean() : null;
    if (g?.kind === "direct") return res.status(404).json({ success: false, message: "Group not found" });
    next();
  } catch (err) {
    next(err);
  }
};

// Groups (controllers/groupController.js). Fixed paths before "/:id".
router.get("/mine", protect, g.myGroups);
router.get("/find", protect, g.findGroups);
router.get("/link/:code", protect, g.byLink);
router.get("/currencies", protect, costs.currencies);
router.post("/", protect, g.createGroup);

router.get("/:id", protect, g.getGroup);
router.patch("/:id", protect, groupOnly, g.updateGroup);
router.post("/:id/join", protect, groupOnly, g.joinGroup);
router.delete("/:id/join", protect, groupOnly, g.cancelRequest);
router.post("/:id/leave", protect, groupOnly, g.leaveGroup);
router.post("/:id/link", protect, groupOnly, g.newLink);

router.post("/:id/invites", protect, groupOnly, g.invite);
router.post("/:id/invites/respond", protect, groupOnly, g.respondToInvite);
router.delete("/:id/invites/:userId", protect, groupOnly, g.cancelInvite);
router.post("/:id/requests/:userId", protect, groupOnly, g.decideRequest);

router.patch("/:id/members/:userId", protect, groupOnly, g.setRole);
router.delete("/:id/members/:userId", protect, groupOnly, g.removeFromGroup);

router.post("/:id/delete-vote", protect, groupOnly, g.startDeleteVote);
router.delete("/:id/delete-vote", protect, groupOnly, g.cancelDeleteVote);
router.post("/:id/delete-vote/ballot", protect, groupOnly, g.castBallot);
router.post("/:id/delete-vote/confirm", protect, groupOnly, g.confirmDelete);

router.put("/:id/location", protect, loc.share);
router.delete("/:id/location", protect, loc.stop);
router.get("/:id/locations", protect, loc.list);

router.get("/:id/messages", protect, chat.listMessages);
router.post("/:id/messages", protect, chat.sendMessage);
router.delete("/:id/messages/:mid", protect, chat.deleteMessage);
router.delete("/:id/messages/:mid/photos", protect, chat.removePhoto);
router.post("/:id/archive", protect, chat.archiveChat);
router.post("/:id/clear", protect, chat.clearChat);

router.get("/:id/costs", protect, groupOnly, costs.listCosts);
router.post("/:id/costs", protect, groupOnly, costs.addCost);
router.put("/:id/costs/:cid", protect, groupOnly, costs.updateCost);
router.delete("/:id/costs/:cid", protect, groupOnly, costs.deleteCost);
router.post("/:id/payments", protect, groupOnly, costs.markPaid);
router.delete("/:id/payments/:pid", protect, groupOnly, costs.undoPaid);
router.put("/:id/trips/:tripId/currency", protect, groupOnly, costs.setHomeCurrency);

router.post("/:id/trips", protect, groupOnly, g.linkTripToGroup);
router.post("/:id/trips/:tripId/decide", protect, groupOnly, g.decideLink);
router.delete("/:id/trips/:tripId/request", protect, groupOnly, g.cancelLinkRequest);
router.delete("/:id/trips/:tripId", protect, groupOnly, g.unlinkTrip);

module.exports = router;
