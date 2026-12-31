const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A group of travellers: people with a leader and co-leaders, and (later) a
// chat and linked trips. kind decides who can find and join it:
//   public   listed in Find groups; anyone joins straight away
//   approval listed; a leader or co-leader says yes to each request
//   private  never listed; joined by an invite to a username or the invite link
// The rules live in utils/groups.js and controllers/groupController.js.

const memberSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["leader", "coleader", "member"], default: "member" },
    joinedAt: { type: Date, default: Date.now },
    // Your own view of the chat: archived (out of Chats until a new message
    // brings it back) and cleared (messages up to then are gone for you; a
    // direct chat with nothing newer leaves your list)
    archived: { type: Boolean, default: false },
    clearedAt: { type: Date, default: null },
  },
  { _id: false },
);

// Someone waiting for a leader's yes. via: "request" (asked from Find groups),
// "link" (opened the invite link), "invite" (a member invited them and they
// accepted).
const requestSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    via: { type: String, enum: ["request", "link", "invite"], default: "request" },
    invitedBy: { type: ObjectId, ref: "User", default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// Someone invited by username, waiting for them to accept
const inviteSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    invitedBy: { type: ObjectId, ref: "User", required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// The leader's proposal to delete the group. It passes when more than half of
// the members (the leader included) say yes, and lapses after 7 days.
const voteSchema = new mongoose.Schema(
  {
    by: { type: ObjectId, ref: "User", required: true },
    startedAt: { type: Date, default: Date.now },
    endsAt: { type: Date, required: true },
    yes: [{ type: ObjectId, ref: "User" }],
    no: [{ type: ObjectId, ref: "User" }],
  },
  { _id: false },
);

// A member asking to link a trip they made; a leader says yes
const linkRequestSchema = new mongoose.Schema(
  {
    trip: { type: ObjectId, ref: "Trip", required: true },
    by: { type: ObjectId, ref: "User", required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    about: { type: String, trim: true, maxlength: 300, default: "" },
    photo: { type: String, default: "" },
    // "direct" is a chat between two people (controllers/dmController.js): never
    // listed, no leader, no trips or costs; only the chat
    kind: { type: String, enum: ["public", "approval", "private", "direct"], default: "private" },
    // A direct chat: the two ids in order, so each pair has one chat
    dmKey: { type: String, unique: true, sparse: true },
    // A direct chat someone hasn't said yes to yet (it's in their Requests):
    // set when they don't follow the person who wrote first
    dmRequest: { type: ObjectId, ref: "User", default: null },
    members: [memberSchema],
    requests: [requestSchema],
    invites: [inviteSchema],
    inviteCode: { type: String, unique: true, sparse: true },
    deleteVote: { type: voteSchema, default: null },
    // Who edits linked trips: "leaders" (leader and co-leaders; a trip's maker
    // too) or "anyone" (members' edits wait for a leader to accept them)
    editMode: { type: String, enum: ["leaders", "anyone"], default: "anyone" },
    linkRequests: [linkRequestSchema],
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true, optimisticConcurrency: true },
);

groupSchema.index({ "members.user": 1 });
groupSchema.index({ "invites.user": 1 });
groupSchema.index({ kind: 1, lastActivityAt: -1 });

module.exports = mongoose.model("Group", groupSchema);
