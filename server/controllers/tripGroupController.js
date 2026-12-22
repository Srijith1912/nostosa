const Trip = require("../models/Trip");
const Group = require("../models/Group");
const TripChange = require("../models/TripChange");
const TripSuggestion = require("../models/TripSuggestion");
const { tripAccess, tripFor } = require("../utils/tripAccess");
const { describeChanges } = require("../utils/tripChanges");
const { logTripChange } = require("../utils/tripLog");
const { notify } = require("../utils/groups");

// Group trips (roadmap 5, step 2): the "What changed" list, and members'
// suggested edits that wait for a leader (groups whose editMode is "anyone").

const PERSON = "name username profilePicture";
const person = (u) => (u && u._id ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" } : null);

async function load(req, res) {
  let trip;
  try {
    trip = await Trip.findById(req.params.id);
  } catch {
    trip = null;
  }
  if (!trip) {
    res.status(404).json({ message: "Trip not found" });
    return {};
  }
  const access = await tripAccess(trip, req.user.id);
  if (!access) {
    res.status(403).json({ message: "Not authorized to view this trip" });
    return {};
  }
  return { trip, access };
}

// GET /api/trips/:id/changes: the latest 30 changes, newest first
exports.listChanges = async (req, res) => {
  try {
    const { trip } = await load(req, res);
    if (!trip) return;
    const changes = await TripChange.find({ trip: trip._id })
      .sort({ at: -1 })
      .limit(30)
      .populate({ path: "user", select: PERSON })
      .populate({ path: "approvedBy", select: PERSON })
      .lean();
    res.status(200).json({
      changes: changes.map((c) => ({ id: c._id, at: c.at, lines: c.lines, user: person(c.user), approvedBy: person(c.approvedBy) })),
    });
  } catch (err) {
    console.error("List changes error:", err);
    res.status(500).json({ message: "Couldn't load the changes." });
  }
};

// GET /api/trips/:id/suggestions: the waiting ones. Leaders (and the trip's
// maker) see all; others see their own.
exports.listSuggestions = async (req, res) => {
  try {
    const { trip, access } = await load(req, res);
    if (!trip) return;
    const filter = { trip: trip._id };
    if (!access.canDecide) filter.by = req.user.id;
    const list = await TripSuggestion.find(filter).sort({ at: -1 }).populate({ path: "by", select: PERSON }).lean();
    res.status(200).json({
      suggestions: list.map((s) => ({
        id: s._id,
        at: s.at,
        by: person(s.by),
        lines: s.lines,
        stale: s.baseVersion !== (trip.version || 0),
      })),
    });
  } catch (err) {
    console.error("List suggestions error:", err);
    res.status(500).json({ message: "Couldn't load the suggestions." });
  }
};

// POST /api/trips/:id/suggestions { generatedItinerary?, title?, startDate?, baseVersion }
// A member's edit in an "anyone" group: it waits for a leader. A newer
// suggestion from the same person replaces their older one.
exports.suggest = async (req, res) => {
  try {
    const { trip, access } = await load(req, res);
    if (!trip) return;
    if (!access.canSuggest) {
      return res.status(403).json({
        message: access.canEdit ? "You can save your changes straight away." : "Only the leaders of this trip's group can change it.",
      });
    }
    const after = {};
    if (req.body.title !== undefined) after.title = String(req.body.title).slice(0, 120);
    if (req.body.generatedItinerary !== undefined) after.generatedItinerary = req.body.generatedItinerary;
    if (req.body.startDate !== undefined) {
      const start = req.body.startDate ? new Date(`${String(req.body.startDate).slice(0, 10)}T00:00:00Z`) : null;
      if (start && Number.isNaN(start.getTime())) return res.status(400).json({ message: "That date isn't valid" });
      after.startDate = start;
    }
    const lines = describeChanges(trip, after);
    if (!lines.length) return res.status(400).json({ message: "Nothing has changed yet." });
    const base = typeof req.body.baseVersion === "number" ? req.body.baseVersion : trip.version || 0;
    await TripSuggestion.deleteMany({ trip: trip._id, by: req.user.id });
    const s = await TripSuggestion.create({
      trip: trip._id,
      by: req.user.id,
      baseVersion: base,
      generatedItinerary: after.generatedItinerary !== undefined ? after.generatedItinerary : null,
      title: after.title !== undefined ? after.title : null,
      startDate: after.startDate || null,
      changesStart: after.startDate !== undefined,
      lines,
    });
    const group = await Group.findById(trip.group).select("name members").lean();
    if (group) {
      const deciders = group.members.filter((m) => m.role !== "member").map((m) => m.user);
      deciders.push(trip.userId);
      await notify(deciders, "trip_suggestion", {
        actor: req.user.id,
        group,
        data: { trip: String(trip._id), tripTitle: trip.title || trip.destination, line: lines[0], more: lines.length - 1 },
      });
    }
    res.status(201).json({ suggestion: { id: s._id, lines } });
  } catch (err) {
    console.error("Suggest error:", err);
    res.status(500).json({ message: "Couldn't send your suggestion. Try again." });
  }
};

// POST /api/trips/:id/suggestions/:sid { accept } — a leader or the trip's maker.
// Accepting works only if the trip hasn't changed since it was suggested.
exports.decideSuggestion = async (req, res) => {
  try {
    const { trip, access } = await load(req, res);
    if (!trip) return;
    if (!access.canDecide) return res.status(403).json({ message: "Only a leader can accept changes." });
    const s = await TripSuggestion.findOne({ _id: req.params.sid, trip: trip._id }).catch(() => null);
    if (!s) return res.status(404).json({ message: "That suggestion isn't there any more." });
    const data = { trip: String(trip._id), tripTitle: trip.title || trip.destination, line: s.lines[0], more: s.lines.length - 1 };
    const group = trip.group ? await Group.findById(trip.group).select("name").lean() : null;

    if (req.body.accept !== true) {
      await s.deleteOne();
      await notify(s.by, "suggestion_declined", { actor: req.user.id, group, data });
      return res.status(200).json({ declined: true });
    }
    if (s.baseVersion !== (trip.version || 0)) {
      return res.status(409).json({
        message: "The trip changed after this was suggested, so accepting it would undo those changes. Decline it and ask for a new one.",
      });
    }
    if (s.title !== null) trip.title = s.title;
    if (s.changesStart) trip.startDate = s.startDate;
    if (s.generatedItinerary) {
      trip.generatedItinerary = s.generatedItinerary;
      const days = s.generatedItinerary?.days;
      if (Array.isArray(days) && days.length > 0) trip.duration = days.length;
    }
    trip.endDate = trip.startDate ? new Date(trip.startDate.getTime() + ((trip.duration || 1) - 1) * 86400000) : null;
    trip.version = (trip.version || 0) + 1;
    trip.editedBy = s.by;
    await trip.save();
    await s.deleteOne();
    await logTripChange(trip, s.by, s.lines, req.user.id);
    await notify(s.by, "suggestion_accepted", { actor: req.user.id, group, data });
    res.status(200).json({ trip: tripFor(trip, access) });
  } catch (err) {
    console.error("Decide suggestion error:", err);
    res.status(500).json({ message: "Couldn't do that. Try again." });
  }
};

// DELETE /api/trips/:id/suggestions/:sid — the person who sent it takes it back
exports.withdrawSuggestion = async (req, res) => {
  try {
    const { trip } = await load(req, res);
    if (!trip) return;
    await TripSuggestion.deleteOne({ _id: req.params.sid, trip: trip._id, by: req.user.id }).catch(() => null);
    res.status(200).json({ withdrawn: true });
  } catch (err) {
    console.error("Withdraw suggestion error:", err);
    res.status(500).json({ message: "Couldn't take it back. Try again." });
  }
};
