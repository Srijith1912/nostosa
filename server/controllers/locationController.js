const mongoose = require("mongoose");
const Group = require("../models/Group");
const LiveLocation = require("../models/LiveLocation");
const { memberOf, sameId } = require("../utils/groups");
const { hiddenPeople } = require("../utils/safety");

// Share my location in a group (roadmap 6). The browser sends a point about
// every 30 s while the app is open (client/src/utils/liveLocation.js); only
// the latest is kept, and only the group's members see it.

const STALE_MS = 15 * 60 * 1000; // no update for this long and it goes
const MAX_MS = 8 * 60 * 60 * 1000;
const PERSON = "name username profilePicture";

async function groupFor(req, res) {
  const group = mongoose.isValidObjectId(req.params.id) ? await Group.findById(req.params.id).select("kind members").lean() : null;
  if (!group || group.kind === "direct") {
    res.status(404).json({ success: false, message: "Group not found" });
    return null;
  }
  if (!memberOf(group, req.user.id)) {
    res.status(403).json({ success: false, message: "Only people in the group can share or see locations." });
    return null;
  }
  return group;
}

// Who's sharing in a group right now (for the chat's little map pin)
async function sharingIn(groupId) {
  const now = new Date();
  const list = await LiveLocation.find({ group: groupId, expireAt: { $gt: now }, $or: [{ until: null }, { until: { $gt: now } }] })
    .select("user")
    .lean();
  return list.map((l) => String(l.user));
}
exports.sharingIn = sharingIn;

// PUT /api/groups/:id/location { lat, lng, accuracy?, until }
//   until: when to stop (an ISO time at most 8 hours ahead), or null for
//   "until I stop". Each update sends the same until.
exports.share = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const { lat, lng, accuracy, until } = req.body || {};
    const la = Number(lat);
    const ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
      return res.status(400).json({ success: false, message: "That isn't a place on the map." });
    }
    const now = Date.now();
    let end = null;
    if (until !== null && until !== undefined) {
      end = new Date(until);
      if (Number.isNaN(end.getTime()) || end.getTime() <= now) return res.status(410).json({ success: false, message: "That share has ended." });
      if (end.getTime() > now + MAX_MS + 60 * 1000) return res.status(400).json({ success: false, message: "Sharing can last up to 8 hours." });
    }
    const expireAt = new Date(Math.min(end ? end.getTime() : Infinity, now + STALE_MS));
    const acc = Number(accuracy);
    await LiveLocation.updateOne(
      { group: group._id, user: req.user.id },
      { $set: { lat: la, lng: ln, accuracy: Number.isFinite(acc) ? Math.round(acc) : null, at: new Date(), until: end, expireAt } },
      { upsert: true },
    );
    res.status(200).json({ success: true, until: end });
  } catch (err) {
    console.error("Share location error:", err);
    res.status(500).json({ success: false, message: "Couldn't share your location. Try again." });
  }
};

// DELETE /api/groups/:id/location: stop sharing (the point goes at once)
exports.stop = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Group not found" });
    await LiveLocation.deleteOne({ group: req.params.id, user: req.user.id });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Stop location error:", err);
    res.status(500).json({ success: false, message: "Couldn't stop sharing. Try again." });
  }
};

// GET /api/groups/:id/locations: everyone in the group sharing right now
// (people who've left, or are blocked either way, are left out)
exports.list = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const now = new Date();
    const hidden = new Set(await hiddenPeople(req.user.id));
    const found = await LiveLocation.find({ group: group._id, expireAt: { $gt: now }, $or: [{ until: null }, { until: { $gt: now } }] })
      .populate({ path: "user", select: PERSON })
      .lean();
    const locations = found
      .filter((l) => l.user && memberOf(group, l.user._id) && !hidden.has(String(l.user._id)))
      .map((l) => ({
        user: { id: l.user._id, name: l.user.name, username: l.user.username || "", profilePicture: l.user.profilePicture || "" },
        mine: sameId(l.user._id, req.user.id),
        lat: l.lat,
        lng: l.lng,
        accuracy: l.accuracy,
        at: l.at,
        until: l.until,
      }));
    res.status(200).json({ success: true, locations });
  } catch (err) {
    console.error("List locations error:", err);
    res.status(500).json({ success: false, message: "Couldn't load the map." });
  }
};
