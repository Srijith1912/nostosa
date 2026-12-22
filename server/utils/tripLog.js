const Group = require("../models/Group");
const Notification = require("../models/Notification");
const TripChange = require("../models/TripChange");

// Records a change to a group trip and tells the rest of the group. One
// unread "changed" line per trip per person: a new change refreshes it
// instead of piling up more.
async function logTripChange(trip, userId, lines, approvedBy = null) {
  if (!trip.group || !lines.length) return;
  try {
    await TripChange.create({ trip: trip._id, user: userId, approvedBy, lines });
    const group = await Group.findById(trip.group).select("name members.user").lean();
    if (!group) return;
    const others = group.members.map((m) => m.user).filter((u) => String(u) !== String(userId));
    const data = { trip: String(trip._id), tripTitle: trip.title || trip.destination, line: lines[0], more: lines.length - 1 };
    await Promise.all(
      others.map((user) =>
        Notification.findOneAndUpdate(
          { user, type: "trip_changed", "data.trip": String(trip._id), read: false },
          { $set: { actor: userId, group: group._id, groupName: group.name, data, createdAt: new Date() } },
          { upsert: true },
        ),
      ),
    );
  } catch (err) {
    console.error("Trip change log:", err.message);
  }
}

module.exports = { logTripChange };
