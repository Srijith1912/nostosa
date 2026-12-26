const mongoose = require("mongoose");
const Trip = require("../models/Trip");
const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");
const PackItem = require("../models/PackItem");
const TripPhoto = require("../models/TripPhoto");
const { tripAccess } = require("../utils/tripAccess");

// Group trips, step 5: shared packing items and the album. Both belong to a
// trip and are seen by whoever can open it (its maker and its group). Adding
// needs the trip to be in a group; what's there stays with the trip if it
// leaves the group, for its maker.

const PERSON = "name username profilePicture";
const person = (u) => (u && u._id ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" } : null);
const sameId = (a, b) => String(a?._id || a) === String(b?._id || b);
const validId = (id) => mongoose.isValidObjectId(id);

const MAX_ITEMS = 100;
const MAX_PHOTOS = 300;
const PHOTOS_AT_ONCE = 20;

class ExtrasError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (res, err, what) => {
  if (err.status) return res.status(err.status).json({ success: false, message: err.message });
  console.error(`${what} error:`, err);
  return res.status(500).json({ success: false, message: "Something went wrong. Try again." });
};

// The trip and what the person may do with it (or throws 404/403)
async function load(req) {
  const trip = validId(req.params.id) ? await Trip.findById(req.params.id).select("userId group startDate duration generatedItinerary.days") : null;
  if (!trip) throw new ExtrasError(404, "Trip not found");
  const access = await tripAccess(trip, req.user.id);
  if (!access) throw new ExtrasError(403, "Not authorized to view this trip");
  return { trip, access };
}

// Everyone who can open the trip right now: its maker and its group
async function peopleOf(trip) {
  const ids = new Set([String(trip.userId)]);
  if (trip.group) {
    const g = await Group.findById(trip.group).select("members.user").lean();
    (g?.members || []).forEach((m) => ids.add(String(m.user)));
  }
  return ids;
}

const needGroup = (trip, what) => {
  if (!trip.group) throw new ExtrasError(409, `${what} needs the trip to be in a group.`);
};

// ---- shared packing ----

function shapeItem(item, me, canModerate, people) {
  // A claim by someone who has left the group no longer counts
  const claimer = item.claimedBy && people.has(String(item.claimedBy._id || item.claimedBy)) ? item.claimedBy : null;
  return {
    id: item._id,
    text: item.text,
    at: item.createdAt,
    addedBy: person(item.addedBy),
    claimedBy: person(claimer),
    mine: sameId(item.addedBy, me),
    claimedByMe: Boolean(claimer) && sameId(claimer, me),
    canRemove: canModerate || sameId(item.addedBy, me),
    canUnclaim: Boolean(claimer) && (canModerate || sameId(claimer, me)),
  };
}

async function packingAnswer(res, trip, access, me, status = 200, extra = {}) {
  const [items, people] = await Promise.all([
    PackItem.find({ trip: trip._id }).sort({ createdAt: 1 }).populate({ path: "addedBy", select: PERSON }).populate({ path: "claimedBy", select: PERSON }).lean(),
    peopleOf(trip),
  ]);
  res.status(status).json({
    success: true,
    items: items.map((i) => shapeItem(i, me, access.canDecide, people)),
    canAdd: Boolean(trip.group),
    max: MAX_ITEMS,
    ...extra,
  });
}

// GET /api/trips/:id/packing
exports.listPacking = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    await packingAnswer(res, trip, access, req.user.id);
  } catch (err) {
    fail(res, err, "List packing");
  }
};

// POST /api/trips/:id/packing { text }
exports.addPackItem = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    needGroup(trip, "Shared packing");
    const text = typeof req.body?.text === "string" ? req.body.text.trim().replace(/\s+/g, " ").slice(0, 80) : "";
    if (!text) throw new ExtrasError(400, "Write what to bring.");
    if ((await PackItem.countDocuments({ trip: trip._id })) >= MAX_ITEMS) {
      throw new ExtrasError(409, `The shared list holds ${MAX_ITEMS} things.`);
    }
    await PackItem.create({ trip: trip._id, text, addedBy: req.user.id });
    await packingAnswer(res, trip, access, req.user.id, 201);
  } catch (err) {
    fail(res, err, "Add pack item");
  }
};

async function itemOf(req, trip) {
  const item = validId(req.params.pid) ? await PackItem.findOne({ _id: req.params.pid, trip: trip._id }) : null;
  if (!item) throw new ExtrasError(404, "That item isn't on the list any more.");
  return item;
}

// POST /api/trips/:id/packing/:pid/claim: "I'll bring it"
exports.claimPackItem = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    needGroup(trip, "Shared packing");
    const me = req.user.id;
    const item = await itemOf(req, trip);
    const people = await peopleOf(trip);
    const taken = item.claimedBy && !sameId(item.claimedBy, me) && people.has(String(item.claimedBy));
    // Only take it if it's still free (or its claimer left), so two taps can't both win
    const done = taken
      ? null
      : await PackItem.findOneAndUpdate(
          { _id: item._id, claimedBy: item.claimedBy || null },
          { $set: { claimedBy: me } },
          { new: true },
        );
    if (!done) {
      return packingAnswer(res, trip, access, me, 409, { message: "Someone already said they'll bring that." });
    }
    await packingAnswer(res, trip, access, me);
  } catch (err) {
    fail(res, err, "Claim pack item");
  }
};

// DELETE /api/trips/:id/packing/:pid/claim: the person bringing it, or a leader
exports.unclaimPackItem = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    const me = req.user.id;
    const item = await itemOf(req, trip);
    if (item.claimedBy && !sameId(item.claimedBy, me) && !access.canDecide) {
      throw new ExtrasError(403, "Only the person bringing it, or a leader, can change that.");
    }
    item.claimedBy = null;
    await item.save();
    await packingAnswer(res, trip, access, me);
  } catch (err) {
    fail(res, err, "Unclaim pack item");
  }
};

// DELETE /api/trips/:id/packing/:pid: whoever added it, or a leader
exports.removePackItem = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    const me = req.user.id;
    const item = await itemOf(req, trip);
    if (!sameId(item.addedBy, me) && !access.canDecide) {
      throw new ExtrasError(403, "Only whoever added it, or a leader, can remove it.");
    }
    await item.deleteOne();
    await packingAnswer(res, trip, access, me);
  } catch (err) {
    fail(res, err, "Remove pack item");
  }
};

// ---- the album ----

const isoDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const dayCount = (trip) => trip.generatedItinerary?.days?.length || trip.duration || 0;
const cleanDate = (s) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : "");
const cleanUrl = (u) => (typeof u === "string" && /^https:\/\/[^\s]{1,500}$/.test(u.trim()) ? u.trim() : "");

// The trip's day for a date, 0-based, or null when it's outside the trip
function dayOf(trip, takenOn) {
  const start = isoDay(trip.startDate);
  if (!start || !takenOn) return null;
  const n = Math.round((Date.parse(takenOn) - Date.parse(start)) / 86400000);
  return n >= 0 && n < dayCount(trip) ? n : null;
}

// A day sent by the client: an index into the trip's days, or null
function pickedDay(trip, raw) {
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n >= dayCount(trip)) throw new ExtrasError(400, "Pick one of the trip's days.");
  return n;
}

function shapePhoto(p, me, canModerate) {
  const own = sameId(p.user, me);
  return {
    id: p._id,
    url: p.url,
    day: p.day,
    takenOn: p.takenOn || "",
    at: p.createdAt,
    user: person(p.user),
    mine: own,
    canRemove: own || sameId(p.addedBy, me) || canModerate,
    canMove: own || sameId(p.addedBy, me) || canModerate,
    fromChat: Boolean(p.message),
  };
}

async function albumAnswer(res, trip, access, me, status = 200, extra = {}) {
  const photos = await TripPhoto.find({ trip: trip._id }).sort({ createdAt: 1 }).populate({ path: "user", select: PERSON }).lean();
  res.status(status).json({
    success: true,
    photos: photos.map((p) => shapePhoto(p, me, access.canDecide)),
    canAdd: Boolean(trip.group),
    max: MAX_PHOTOS,
    ...extra,
  });
}

// GET /api/trips/:id/photos
exports.listAlbum = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    await albumAnswer(res, trip, access, req.user.id);
  } catch (err) {
    fail(res, err, "List album");
  }
};

async function roomFor(trip, n) {
  const have = await TripPhoto.countDocuments({ trip: trip._id });
  if (have + n > MAX_PHOTOS) {
    const left = Math.max(0, MAX_PHOTOS - have);
    throw new ExtrasError(409, left ? `The album has room for ${left} more.` : `The album is full (${MAX_PHOTOS} photos).`);
  }
}

// POST /api/trips/:id/photos { photos: [{ url, takenOn? }] }: photos you took,
// already uploaded (shrunk in the browser first). Each goes on the day it was
// taken when that's one of the trip's days.
exports.addAlbumPhotos = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    needGroup(trip, "The album");
    const me = req.user.id;
    const list = (Array.isArray(req.body?.photos) ? req.body.photos : [])
      .map((p) => ({ url: cleanUrl(p?.url), takenOn: cleanDate(p?.takenOn) }))
      .filter((p) => p.url)
      .slice(0, PHOTOS_AT_ONCE);
    if (!list.length) throw new ExtrasError(400, "Add a photo first.");
    await roomFor(trip, list.length);
    await TripPhoto.insertMany(
      list.map((p) => ({ trip: trip._id, user: me, addedBy: me, url: p.url, takenOn: p.takenOn, day: dayOf(trip, p.takenOn) })),
      { ordered: false },
    ).catch((err) => {
      if (err.code !== 11000 && !err.writeErrors) throw err; // the same photo twice is skipped
    });
    await albumAnswer(res, trip, access, me, 201);
  } catch (err) {
    fail(res, err, "Add album photos");
  }
};

// POST /api/trips/:id/photos/from-chat { message, url }: a photo from the
// group's chat. It stays credited to whoever sent it.
exports.addChatPhoto = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    needGroup(trip, "The album");
    const me = req.user.id;
    const url = cleanUrl(req.body?.url);
    const m = validId(req.body?.message)
      ? await GroupMessage.findOne({ _id: req.body.message, group: trip.group, deleted: false }).select("user photos createdAt")
      : null;
    if (!m || !url || !m.photos.includes(url)) throw new ExtrasError(404, "That photo isn't in the chat any more.");
    if (await TripPhoto.exists({ trip: trip._id, url })) {
      return albumAnswer(res, trip, access, me, 200, { message: "It's already in the album." });
    }
    await roomFor(trip, 1);
    const takenOn = isoDay(m.createdAt);
    await TripPhoto.create({ trip: trip._id, user: m.user, addedBy: me, url, takenOn, day: dayOf(trip, takenOn), message: m._id });
    await albumAnswer(res, trip, access, me, 201);
  } catch (err) {
    if (err.code === 11000) return res.status(200).json({ success: true, message: "It's already in the album." });
    fail(res, err, "Add chat photo");
  }
};

async function photoOf(req, trip) {
  const photo = validId(req.params.pid) ? await TripPhoto.findOne({ _id: req.params.pid, trip: trip._id }) : null;
  if (!photo) throw new ExtrasError(404, "That photo isn't in the album any more.");
  return photo;
}
const mayChange = (photo, me, access) => sameId(photo.user, me) || sameId(photo.addedBy, me) || access.canDecide;

// PATCH /api/trips/:id/photos/:pid { day }: move it to another day (or null)
exports.moveAlbumPhoto = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    const me = req.user.id;
    const photo = await photoOf(req, trip);
    if (!mayChange(photo, me, access)) throw new ExtrasError(403, "Only whoever added it, or a leader, can move it.");
    photo.day = pickedDay(trip, req.body?.day);
    await photo.save();
    await albumAnswer(res, trip, access, me);
  } catch (err) {
    fail(res, err, "Move album photo");
  }
};

// DELETE /api/trips/:id/photos/:pid: who took it, who added it, or a leader.
// The file stays on Cloudinary (as with posts); the chat keeps its copy.
exports.removeAlbumPhoto = async (req, res) => {
  try {
    const { trip, access } = await load(req);
    const me = req.user.id;
    const photo = await photoOf(req, trip);
    if (!mayChange(photo, me, access)) throw new ExtrasError(403, "Only whoever added it, or a leader, can remove it.");
    await photo.deleteOne();
    await albumAnswer(res, trip, access, me);
  } catch (err) {
    fail(res, err, "Remove album photo");
  }
};
