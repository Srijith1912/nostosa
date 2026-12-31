const mongoose = require("mongoose");
const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { sameId } = require("../utils/groups");
const { eitherBlocked } = require("../utils/safety");

// Direct messages (roadmap 6): a chat between two people. It's kept as a Group
// of kind "direct" with both as members, so the chat itself (messages,
// photos, replies, deleting, the 4-second check, unread counts) is the group
// chat's (controllers/chatController.js). Anyone can write to anyone they
// haven't blocked; when the other person doesn't follow you, the chat waits
// in their Requests (dmRequest) until they accept it or answer.

const PERSON = "name username profilePicture isPrivate bannedAt";
const validId = (id) => mongoose.isValidObjectId(id);
const keyOf = (a, b) => [String(a), String(b)].sort().join(":");

// The direct chat between two people, made if there isn't one:
// { chat } (with name, kind, members and dmRequest) or { status, message }
async function openChat(me, userId) {
  if (!validId(userId)) return { status: 404, message: "We couldn't find that person." };
  if (sameId(userId, me)) return { status: 400, message: "You can't message yourself." };
  const other = await User.findById(userId).select("name following bannedAt").lean();
  if (!other || other.bannedAt) return { status: 404, message: "We couldn't find that person." };
  if (await eitherBlocked(me, userId)) return { status: 403, message: "You can't message this person." };

  const dmKey = keyOf(me, userId);
  const FIELDS = "name kind members dmRequest";
  let chat = await Group.findOne({ dmKey }).select(FIELDS);
  if (!chat) {
    // People who follow you get it straight away; anyone else gets a request
    const follows = (other.following || []).some((id) => sameId(id, me));
    try {
      chat = await Group.create({
        name: "Direct chat",
        kind: "direct",
        dmKey,
        dmRequest: follows ? null : userId,
        members: [
          { user: me, role: "member", joinedAt: new Date() },
          { user: userId, role: "member", joinedAt: new Date() },
        ],
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      chat = await Group.findOne({ dmKey }).select(FIELDS); // made at the same moment by the other side
    }
  }
  return { chat };
}
exports.openChat = openChat;

// POST /api/dms { userId }: the chat with that person, made if there isn't one
exports.startChat = async (req, res) => {
  try {
    const { chat, status, message } = await openChat(req.user.id, (req.body || {}).userId);
    if (!chat) return res.status(status).json({ success: false, message });
    res.status(200).json({ success: true, id: chat._id });
  } catch (err) {
    console.error("Start chat error:", err);
    res.status(500).json({ success: false, message: "Couldn't open the chat. Try again." });
  }
};

// The direct chat, if the person is in it
async function chatFor(req, res) {
  const chat = validId(req.params.id) ? await Group.findOne({ _id: req.params.id, kind: "direct", "members.user": req.user.id }) : null;
  if (!chat) res.status(404).json({ success: false, message: "Chat not found" });
  return chat;
}

// POST /api/dms/:id/accept: move a request into your chats
exports.accept = async (req, res) => {
  try {
    const chat = await chatFor(req, res);
    if (!chat) return;
    if (sameId(chat.dmRequest, req.user.id)) {
      await Group.updateOne({ _id: chat._id }, { $set: { dmRequest: null } });
      await Notification.updateMany({ user: req.user.id, type: "dm_request", group: chat._id }, { $set: { read: true } });
    }
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Accept chat error:", err);
    res.status(500).json({ success: false, message: "Couldn't accept it. Try again." });
  }
};

// DELETE /api/dms/:id: turn a request down. The chat and its messages go for
// both; writing again starts a new request.
exports.decline = async (req, res) => {
  try {
    const chat = await chatFor(req, res);
    if (!chat) return;
    if (!sameId(chat.dmRequest, req.user.id)) {
      return res.status(400).json({ success: false, message: "Only a request can be deleted. You can block the person instead." });
    }
    await removeChats([chat._id]);
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Decline chat error:", err);
    res.status(500).json({ success: false, message: "Couldn't delete it. Try again." });
  }
};

// Direct chats and everything in them, gone (a declined request, a deleted account)
async function removeChats(ids) {
  if (!ids.length) return;
  await Promise.all([
    GroupMessage.deleteMany({ group: { $in: ids } }),
    Notification.deleteMany({ group: { $in: ids } }),
    Group.deleteMany({ _id: { $in: ids }, kind: "direct" }),
  ]);
}
exports.removeChats = removeChats;

// For the group controller's GET /:id: a direct chat as its page shows it,
// named after the other person
exports.directView = (group, me) => {
  const other = group.members.find((m) => m.user && !sameId(m.user._id || m.user, me))?.user;
  const who = other && other._id ? { id: other._id, name: other.name, username: other.username || "", profilePicture: other.profilePicture || "" } : null;
  return {
    id: group._id,
    kind: "direct",
    name: who?.name || "A former member",
    photo: who?.profilePicture || "",
    other: who,
    request: group.dmRequest ? (sameId(group.dmRequest, me) ? "incoming" : "outgoing") : null,
    myRole: "member",
    myStatus: "member",
    archived: Boolean(group.members.find((m) => m.user && sameId(m.user._id || m.user, me))?.archived),
    memberCount: group.members.length,
    members: group.members.filter((m) => m.user && m.user._id).map((m) => ({ id: m.user._id, name: m.user.name, username: m.user.username || "", profilePicture: m.user.profilePicture || "", role: "member" })),
    trips: [],
    deleteVote: null,
    lastActivityAt: group.lastActivityAt,
  };
};

exports.PERSON = PERSON;
