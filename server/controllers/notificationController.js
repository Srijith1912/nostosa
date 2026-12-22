const mongoose = require("mongoose");
require("../models/Group"); // for populate("group")
const Notification = require("../models/Notification");

// The bell. Lines are written by utils/groups.js notify().

const PERSON = "name username profilePicture";

// GET /api/notifications/count: { unread } — cheap, for the bell's dot
exports.unreadCount = async (req, res) => {
  try {
    const unread = await Notification.countDocuments({ user: req.user.id, read: false });
    res.status(200).json({ success: true, unread });
  } catch (err) {
    console.error("Unread count error:", err);
    res.status(500).json({ success: false, message: "Couldn't check the bell." });
  }
};

// GET /api/notifications: the latest 40, with whether an invite or a request
// is still waiting (so the bell only offers buttons that still do something)
exports.list = async (req, res) => {
  try {
    const me = req.user.id;
    const items = await Notification.find({ user: me })
      .sort({ createdAt: -1 })
      .limit(40)
      .populate({ path: "actor", select: PERSON })
      .populate({ path: "group", select: "name kind photo invites.user requests.user linkRequests.trip" })
      .lean();

    const out = items.map((n) => {
      const g = n.group;
      let pending = false;
      if (g && n.type === "group_invite") pending = (g.invites || []).some((i) => i.user.toString() === me);
      if (g && n.type === "join_request" && n.actor) {
        pending = (g.requests || []).some((r) => r.user.toString() === n.actor._id.toString());
      }
      if (g && n.type === "link_request") pending = (g.linkRequests || []).some((r) => r.trip.toString() === n.data?.trip);
      return {
        id: n._id,
        type: n.type,
        read: n.read,
        createdAt: n.createdAt,
        pending,
        data: n.data || {},
        actor: n.actor ? { id: n.actor._id, name: n.actor.name, username: n.actor.username || "", profilePicture: n.actor.profilePicture || "" } : null,
        group: g ? { id: g._id, name: g.name, kind: g.kind, photo: g.photo || "" } : null,
        groupName: g ? g.name : n.groupName,
      };
    });
    const unread = await Notification.countDocuments({ user: me, read: false });
    res.status(200).json({ success: true, items: out, unread });
  } catch (err) {
    console.error("Notifications error:", err);
    res.status(500).json({ success: false, message: "Couldn't load the bell." });
  }
};

// POST /api/notifications/read { ids? } — those, or all of them
exports.markRead = async (req, res) => {
  try {
    const filter = { user: req.user.id, read: false };
    if (Array.isArray(req.body?.ids)) {
      filter._id = { $in: req.body.ids.filter((id) => mongoose.isValidObjectId(id)).slice(0, 100) };
    }
    await Notification.updateMany(filter, { $set: { read: true } });
    const unread = await Notification.countDocuments({ user: req.user.id, read: false });
    res.status(200).json({ success: true, unread });
  } catch (err) {
    console.error("Mark read error:", err);
    res.status(500).json({ success: false, message: "Couldn't update the bell." });
  }
};

// Kept for the account deletion: lines about someone, and lines to them
exports.forgetPerson = async (userId) => {
  await Notification.deleteMany({ $or: [{ user: userId }, { actor: userId }] });
};
