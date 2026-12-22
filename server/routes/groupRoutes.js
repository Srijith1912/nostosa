const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const g = require("../controllers/groupController");
const chat = require("../controllers/chatController");
const costs = require("../controllers/costController");

// Groups (controllers/groupController.js). Fixed paths before "/:id".
router.get("/mine", protect, g.myGroups);
router.get("/find", protect, g.findGroups);
router.get("/link/:code", protect, g.byLink);
router.get("/currencies", protect, costs.currencies);
router.post("/", protect, g.createGroup);

router.get("/:id", protect, g.getGroup);
router.patch("/:id", protect, g.updateGroup);
router.post("/:id/join", protect, g.joinGroup);
router.delete("/:id/join", protect, g.cancelRequest);
router.post("/:id/leave", protect, g.leaveGroup);
router.post("/:id/link", protect, g.newLink);

router.post("/:id/invites", protect, g.invite);
router.post("/:id/invites/respond", protect, g.respondToInvite);
router.delete("/:id/invites/:userId", protect, g.cancelInvite);
router.post("/:id/requests/:userId", protect, g.decideRequest);

router.patch("/:id/members/:userId", protect, g.setRole);
router.delete("/:id/members/:userId", protect, g.removeFromGroup);

router.post("/:id/delete-vote", protect, g.startDeleteVote);
router.delete("/:id/delete-vote", protect, g.cancelDeleteVote);
router.post("/:id/delete-vote/ballot", protect, g.castBallot);

router.get("/:id/messages", protect, chat.listMessages);
router.post("/:id/messages", protect, chat.sendMessage);
router.delete("/:id/messages/:mid", protect, chat.deleteMessage);

router.get("/:id/costs", protect, costs.listCosts);
router.post("/:id/costs", protect, costs.addCost);
router.put("/:id/costs/:cid", protect, costs.updateCost);
router.delete("/:id/costs/:cid", protect, costs.deleteCost);
router.post("/:id/payments", protect, costs.markPaid);
router.delete("/:id/payments/:pid", protect, costs.undoPaid);
router.put("/:id/trips/:tripId/currency", protect, costs.setHomeCurrency);

router.post("/:id/trips", protect, g.linkTripToGroup);
router.post("/:id/trips/:tripId/decide", protect, g.decideLink);
router.delete("/:id/trips/:tripId/request", protect, g.cancelLinkRequest);
router.delete("/:id/trips/:tripId", protect, g.unlinkTrip);
router.post("/:id/trips/:tripId/vote", protect, g.startTripVote);
router.delete("/:id/trips/:tripId/vote", protect, g.cancelTripVote);
router.post("/:id/trips/:tripId/vote/ballot", protect, g.castTripBallot);

module.exports = router;
