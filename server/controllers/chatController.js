const mongoose = require("mongoose");
const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");
const Notification = require("../models/Notification");
const Trip = require("../models/Trip");
const TripPhoto = require("../models/TripPhoto");
const { memberOf, roleOf, leads, sameId } = require("../utils/groups");
const { hiddenPeople, eitherBlocked } = require("../utils/safety");
const { sharingIn } = require("./locationController");

// A group's chat (roadmap 5, step 3). The free server can't push, so the page
// asks for new messages every few seconds (?after=). Each message rings the
// bell once per group: one unread "chat" line per person, counting up.

const PAGE = 40;
const PERSON = "name username profilePicture";
const person = (u) =>
  u && u._id ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" } : null;
const validId = (id) => mongoose.isValidObjectId(id);
const snippet = (m) => {
  if (m.deleted) return "";
  if (m.text) return m.text.slice(0, 140);
  if (m.photos?.length) return m.photos.length === 1 ? "Sent a photo" : `Sent ${m.photos.length} photos`;
  if (m.share) return `Shared ${m.share.title}`;
  return "";
};

function shape(m, me, album) {
  const r = m.replyTo && m.replyTo._id ? m.replyTo : null;
  return {
    // Its photos that are in one of the group's trip albums
    inAlbum: m.deleted ? [] : album?.get(String(m._id)) || [],
    id: m._id,
    at: m.createdAt,
    user: person(m.user),
    mine: sameId(m.user?._id || m.user, me),
    deleted: m.deleted,
    deletedBy: m.deleted ? m.deletedBy || "sender" : "",
    text: m.deleted ? "" : m.text,
    photos: m.deleted ? [] : m.photos,
    share: m.deleted ? null : m.share,
    story: m.deleted ? null : m.story || null,
    replyTo: r
      ? { id: r._id, user: person(r.user), text: snippet(r), deleted: r.deleted }
      : m.replyTo
        ? { id: m.replyTo, user: null, text: "", deleted: true }
        : null,
  };
}

const POPULATE = [
  { path: "user", select: PERSON },
  { path: "replyTo", select: "user text photos share deleted", populate: { path: "user", select: PERSON } },
];

// Which of these messages' photos are in an album: message id → [url]
async function albumOf(messages) {
  const ids = messages.filter((m) => m.photos?.length && !m.deleted).map((m) => m._id);
  const map = new Map();
  if (!ids.length) return map;
  const found = await TripPhoto.find({ message: { $in: ids } }).select("message url").lean();
  found.forEach((p) => map.set(String(p.message), [...(map.get(String(p.message)) || []), p.url]));
  return map;
}

// The group, if the person is in it (else answers 404/403 and returns null)
async function groupFor(req, res) {
  if (!validId(req.params.id)) {
    res.status(404).json({ success: false, message: "Group not found" });
    return null;
  }
  const group = await Group.findById(req.params.id).select("name kind members dmRequest");
  if (!group) {
    res.status(404).json({ success: false, message: "Group not found" });
    return null;
  }
  if (!memberOf(group, req.user.id)) {
    res.status(403).json({ success: false, message: "Only people in the group can see its chat." });
    return null;
  }
  return group;
}

// Seeing the chat puts its bell line to rest
const seen = (groupId, me) =>
  Notification.updateMany({ user: me, type: { $in: ["chat", "dm_request"] }, group: groupId, read: false }, { $set: { read: true } }).catch(() => {});

// GET /api/groups/:id/messages            the latest 40, oldest first, and more: true if there are earlier ones
// GET /api/groups/:id/messages?before=ID  the 40 before that message
// GET /api/groups/:id/messages?after=ID   everything newer than that message (the page's check every few seconds)
exports.listMessages = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const me = req.user.id;
    const { before, after } = req.query;
    let messages;
    let more = false;
    const mine = { hiddenFor: { $ne: me } }; // not the ones you deleted for yourself
    // nor anything from before you cleared (or deleted) the chat
    const cleared = group.members.find((m) => sameId(m.user, me))?.clearedAt;
    if (cleared) mine.createdAt = { $gt: cleared };
    if (after && validId(after)) {
      messages = await GroupMessage.find({ group: group._id, _id: { $gt: after }, ...mine }).sort({ _id: 1 }).limit(200).populate(POPULATE).lean();
    } else {
      const filter = { group: group._id, ...mine };
      if (before && validId(before)) filter._id = { $lt: before };
      const found = await GroupMessage.find(filter).sort({ _id: -1 }).limit(PAGE + 1).populate(POPULATE).lean();
      more = found.length > PAGE;
      messages = found.slice(0, PAGE).reverse();
    }
    await seen(group._id, me);
    const album = await albumOf(messages);
    // Messages from someone blocked (either way) come folded on the page
    const hidden = new Set(await hiddenPeople(me));
    const shaped = messages.map((m) => {
      const s = shape(m, me, album);
      return hidden.has(String(m.user?._id || m.user)) && !s.deleted ? { ...s, fromBlocked: true } : s;
    });
    // Who's sharing their location right now (a pin by their picture)
    const sharing = group.kind === "direct" ? [] : await sharingIn(group._id);
    res.status(200).json({ success: true, messages: shaped, more, canModerate: leads(roleOf(group, me)), sharing });
  } catch (err) {
    console.error("List messages error:", err);
    res.status(500).json({ success: false, message: "Couldn't load the chat." });
  }
};

// A card for one of the group's trips, a day of it or a stop, or a message why not
async function shareCard(share, groupId) {
  if (!share || typeof share !== "object") return { card: null };
  if (!["trip", "day", "stop"].includes(share.kind) || !validId(share.trip)) return { error: "That can't be shared." };
  const trip = await Trip.findOne({ _id: share.trip, group: groupId }).select("title destination duration generatedItinerary").lean();
  if (!trip) return { error: "Only this group's trips can be shared here." };
  const days = trip.generatedItinerary?.days || [];
  const name = trip.title || `Trip to ${trip.destination}`;
  if (share.kind === "trip") {
    const first = days[0]?.activities?.[0];
    return {
      card: {
        kind: "trip",
        trip: trip._id,
        title: name,
        subtitle: `${trip.destination} · ${trip.duration} ${trip.duration === 1 ? "day" : "days"}`,
        imageQuery: first?.imageQuery || trip.destination,
      },
    };
  }
  const d = Number(share.day);
  const day = Number.isInteger(d) ? days[d] : null;
  if (!day) return { error: "That day isn't in the trip any more." };
  if (share.kind === "day") {
    const n = day.activities?.length || 0;
    return {
      card: {
        kind: "day",
        trip: trip._id,
        day: d,
        title: `Day ${d + 1}${day.theme ? `: ${day.theme}` : ""}`,
        subtitle: `${name} · ${n} ${n === 1 ? "stop" : "stops"}`,
        imageQuery: day.activities?.[0]?.imageQuery || trip.destination,
      },
    };
  }
  const s = Number(share.stop);
  const stop = Number.isInteger(s) ? day.activities?.[s] : null;
  if (!stop) return { error: "That stop isn't in the trip any more." };
  return {
    card: {
      kind: "stop",
      trip: trip._id,
      day: d,
      stop: s,
      title: stop.title || stop.place || "A stop",
      subtitle: `Day ${d + 1}${stop.time ? ` · ${stop.time}` : ""} · ${name}`,
      imageQuery: stop.imageQuery || stop.place || trip.destination,
    },
  };
}

const cleanPhotos = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((u) => typeof u === "string" && /^https:\/\/[^\s]{1,500}$/.test(u.trim()))
    .map((u) => u.trim())
    .slice(0, 4);

// POST /api/groups/:id/messages { text?, photos?, replyTo?, share? }
exports.sendMessage = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const me = req.user.id;
    const text = typeof req.body.text === "string" ? req.body.text.trim().slice(0, 2000) : "";
    const photos = cleanPhotos(req.body.photos);
    const direct = group.kind === "direct";
    const otherId = direct ? group.members.map((m) => m.user).find((u) => !sameId(u, me)) : null;
    if (direct && (!otherId || (await eitherBlocked(me, otherId)))) {
      return res.status(403).json({ success: false, message: "You can't message this person." });
    }
    if (direct && req.body.share) return res.status(400).json({ success: false, message: "Trips can only be shared in a group." });
    const { card, error } = await shareCard(req.body.share, group._id);
    if (error) return res.status(400).json({ success: false, message: error });
    if (!text && !photos.length && !card) return res.status(400).json({ success: false, message: "Write something first." });
    let replyTo = null;
    if (req.body.replyTo) {
      const r = validId(req.body.replyTo) ? await GroupMessage.findOne({ _id: req.body.replyTo, group: group._id }).select("_id") : null;
      if (!r) return res.status(400).json({ success: false, message: "That message isn't there any more." });
      replyTo = r._id;
    }
    const message = await deliver(group, me, { text, photos, replyTo, share: card });
    const full = await GroupMessage.findById(message._id).populate(POPULATE).lean();
    res.status(201).json({ success: true, message: shape(full, me) });
  } catch (err) {
    console.error("Send message error:", err);
    res.status(500).json({ success: false, message: "Couldn't send that. Try again." });
  }
};

// Saves a message and rings the bell. group needs name, kind, members and
// dmRequest. Also used for a reply to a story (controllers/storyController.js).
async function deliver(group, me, fields) {
  const direct = group.kind === "direct";
  const message = await GroupMessage.create({ group: group._id, user: me, ...fields });
  // Answering a request accepts it
  const accepting = direct && sameId(group.dmRequest, me);
  // A new message brings the chat back for anyone who archived it
  await Group.updateOne(
    { _id: group._id },
    { $set: { lastActivityAt: new Date(), "members.$[].archived": false, ...(accepting ? { dmRequest: null } : {}) } },
  );
  if (accepting) await Notification.updateMany({ user: me, type: "dm_request", group: group._id }, { $set: { read: true } });

  // A request rings the bell once ("X wants to message you"), not per message
  if (direct && group.dmRequest && !accepting) {
    await Notification.updateOne(
      { user: group.dmRequest, type: "dm_request", group: group._id, read: false },
      { $set: { actor: me, groupName: "", "data.last": snippet(message), createdAt: new Date() } },
      { upsert: true },
    ).catch((err) => console.error("Request bell:", err.message));
    return message;
  }

  // The bell: one unread line per group, counting the messages
  const others = group.members.map((m) => m.user).filter((u) => !sameId(u, me));
  if (others.length) {
    await Notification.bulkWrite(
      others.map((user) => ({
        updateOne: {
          filter: { user, type: "chat", group: group._id, read: false },
          update: {
            $set: { actor: me, groupName: direct ? "" : group.name, "data.last": snippet(message), "data.direct": direct, createdAt: new Date() },
            $inc: { "data.count": 1 },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    ).catch((err) => console.error("Chat bell:", err.message));
  }
  return message;
}
exports.deliver = deliver;

// POST /api/groups/:id/archive { archived } — your own view: an archived chat
// leaves Chats for Archived until someone writes in it again
exports.archiveChat = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const archived = req.body?.archived !== false;
    await Group.updateOne({ _id: group._id, "members.user": req.user.id }, { $set: { "members.$.archived": archived } });
    res.status(200).json({ success: true, archived });
  } catch (err) {
    console.error("Archive chat error:", err);
    res.status(500).json({ success: false, message: "Couldn't change that. Try again." });
  }
};

// POST /api/groups/:id/clear — the messages so far go for you alone (the others
// keep theirs). A direct chat then leaves your list until a new message comes
// ("Delete chat"); a group stays, empty ("Clear chat").
exports.clearChat = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    await Group.updateOne({ _id: group._id, "members.user": req.user.id }, { $set: { "members.$.clearedAt": new Date(), "members.$.archived": false } });
    await seen(group._id, req.user.id);
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Clear chat error:", err);
    res.status(500).json({ success: false, message: "Couldn't clear the chat. Try again." });
  }
};

// DELETE /api/groups/:id/messages/:mid?for=me|everyone
//   for=me        hides it for you alone (any message, even a deleted one)
//   for=everyone  the sender, or a leader or co-leader for anyone's: it stays
//                 as "Message deleted" (by a leader, when it was one)
exports.deleteMessage = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const me = req.user.id;
    if (!validId(req.params.mid)) return res.status(404).json({ success: false, message: "Message not found" });
    const found = await GroupMessage.findOne({ _id: req.params.mid, group: group._id }).select("user");
    if (!found) return res.status(404).json({ success: false, message: "That message isn't there any more." });
    if (req.query.for === "me") {
      await GroupMessage.updateOne({ _id: found._id }, { $addToSet: { hiddenFor: me } });
      return res.status(200).json({ success: true, hidden: true });
    }
    const own = sameId(found.user, me);
    if (!own && !leads(roleOf(group, me))) {
      return res.status(403).json({ success: false, message: "You can delete other people's messages just for yourself." });
    }
    const m = await GroupMessage.findByIdAndUpdate(
      found._id,
      { $set: { deleted: true, deletedBy: own ? "sender" : "leader", text: "", photos: [], share: null } },
      { new: true },
    ).populate(POPULATE);
    res.status(200).json({ success: true, message: shape(m.toObject(), me) });
  } catch (err) {
    console.error("Delete message error:", err);
    res.status(500).json({ success: false, message: "Couldn't delete it. Try again." });
  }
};

// DELETE /api/groups/:id/messages/:mid/photos { url } — takes one photo out of
// a message (the sender, or a leader or co-leader). A message left with
// nothing in it counts as deleted.
exports.removePhoto = async (req, res) => {
  try {
    const group = await groupFor(req, res);
    if (!group) return;
    const me = req.user.id;
    const m = validId(req.params.mid) ? await GroupMessage.findOne({ _id: req.params.mid, group: group._id }) : null;
    if (!m || m.deleted) return res.status(404).json({ success: false, message: "That message isn't there any more." });
    const own = sameId(m.user, me);
    if (!own && !leads(roleOf(group, me))) return res.status(403).json({ success: false, message: "Only the sender or a leader can remove it." });
    const url = typeof req.body?.url === "string" ? req.body.url : "";
    if (!m.photos.includes(url)) return res.status(404).json({ success: false, message: "That photo isn't in the message." });
    m.photos = m.photos.filter((p) => p !== url);
    if (!m.photos.length && !m.text && !m.share) {
      m.deleted = true;
      m.deletedBy = own ? "sender" : "leader";
    }
    await m.save();
    const full = await GroupMessage.findById(m._id).populate(POPULATE).lean();
    res.status(200).json({ success: true, message: shape(full, me) });
  } catch (err) {
    console.error("Remove photo error:", err);
    res.status(500).json({ success: false, message: "Couldn't remove it. Try again." });
  }
};
