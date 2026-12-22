const crypto = require("crypto");
const Group = require("../models/Group");
const Trip = require("../models/Trip");
const GroupMessage = require("../models/GroupMessage");
const Cost = require("../models/Cost");
const Payment = require("../models/Payment");
const Notification = require("../models/Notification");

// The rules of groups (models/Group.js), kept apart from the routes so they
// read in one place.

const VOTE_DAYS = 7;
const KINDS = ["public", "approval", "private"];
const LEADERS = ["leader", "coleader"];

const sameId = (a, b) => a != null && b != null && a.toString() === b.toString();
const idOf = (ref) => (ref && ref._id ? ref._id : ref);

const memberOf = (group, userId) => group.members.find((m) => sameId(idOf(m.user), userId));
const roleOf = (group, userId) => memberOf(group, userId)?.role || null;
const leads = (role) => LEADERS.includes(role);
const leaderOf = (group) => group.members.find((m) => m.role === "leader");

const newInviteCode = () => crypto.randomBytes(8).toString("base64url").slice(0, 10);

// More than half of the members, the leader included
const votesNeeded = (group) => Math.floor(group.members.length / 2) + 1;

function addMember(group, userId) {
  if (!memberOf(group, userId)) group.members.push({ user: userId, role: "member", joinedAt: new Date() });
  group.requests = group.requests.filter((r) => !sameId(idOf(r.user), userId));
  group.invites = group.invites.filter((i) => !sameId(idOf(i.user), userId));
  group.lastActivityAt = new Date();
}

// Who leads when the leader goes: the co-leader who joined first; with no
// co-leaders, the member who joined first. Returns that member, or null.
function successor(group) {
  const byJoin = (a, b) => new Date(a.joinedAt) - new Date(b.joinedAt);
  const coleaders = group.members.filter((m) => m.role === "coleader").sort(byJoin);
  if (coleaders.length) return coleaders[0];
  return [...group.members].sort(byJoin)[0] || null;
}

// Takes someone out of the group, their votes and the things they started.
// Returns { newLeader } (a member) when the leader was the one who left.
function removeMember(group, userId) {
  const leaving = memberOf(group, userId);
  if (!leaving) return { newLeader: null };
  group.members = group.members.filter((m) => !sameId(idOf(m.user), userId));
  group.linkRequests = (group.linkRequests || []).filter((r) => !sameId(idOf(r.by), userId));
  for (const v of group.tripVotes || []) {
    v.yes = v.yes.filter((id) => !sameId(id, userId));
    v.no = v.no.filter((id) => !sameId(id, userId));
  }
  if (group.deleteVote) {
    group.deleteVote.yes = group.deleteVote.yes.filter((id) => !sameId(id, userId));
    group.deleteVote.no = group.deleteVote.no.filter((id) => !sameId(id, userId));
  }
  let newLeader = null;
  if (leaving.role === "leader" && group.members.length) {
    newLeader = successor(group);
    newLeader.role = "leader";
    // A vote the old leader started ends with them
    group.deleteVote = null;
  }
  return { newLeader };
}

// "passed", "lapsed", "open", or null when there's no vote
function voteState(group) {
  const v = group.deleteVote;
  if (!v) return null;
  if (v.yes.length >= votesNeeded(group)) return "passed";
  if (new Date(v.endsAt) <= new Date()) return "lapsed";
  return "open";
}

// Saves a change to a group, trying again when two people changed it at the
// same moment. change(group) edits it and returns what the route answers with
// (or { deleted: true } after deleteGroup); it may throw a GroupError. Its
// after(group) runs once the save worked: bell lines go there, so a retry
// never sends them twice.
class GroupError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function changeGroup(groupId, change) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const group = await Group.findById(groupId);
    if (!group) throw new GroupError(404, "That group doesn't exist any more.");
    const result = (await change(group)) || {};
    if (result.deleted) return result;
    try {
      if (group.isModified()) await group.save();
    } catch (err) {
      if (err.name === "VersionError") continue;
      throw err;
    }
    if (result.after) await result.after(group);
    return { ...result, group };
  }
  throw new GroupError(409, "Lots happening in this group right now. Try again.");
}

// Writes bell lines. users: one id or a list; the actor never gets their own.
async function notify(users, type, { actor = null, group = null, data = {} } = {}) {
  const list = (Array.isArray(users) ? users : [users]).map(idOf).filter((u) => u && !sameId(u, actor));
  const unique = [...new Map(list.map((u) => [u.toString(), u])).values()];
  if (!unique.length) return;
  const docs = unique.map((user) => ({
    user,
    type,
    actor,
    group: group ? group._id : null,
    groupName: group ? group.name : "",
    data,
  }));
  try {
    await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    // A missed bell line shouldn't undo what the person did
    console.error("Notify error:", err.message);
  }
}

const leaderIds = (group) => group.members.filter((m) => leads(m.role)).map((m) => idOf(m.user));
const memberIds = (group) => group.members.map((m) => idOf(m.user));

// "passed", "lapsed" or "open" for a vote to delete a linked trip
function tripVoteState(group, vote) {
  if (vote.yes.length >= votesNeeded(group)) return "passed";
  if (new Date(vote.endsAt) <= new Date()) return "lapsed";
  return "open";
}

// Deletes a group and tells everyone who was in it. Its trips go back to
// whoever made them; its chat and costs go with it.
async function deleteGroup(group, actor) {
  const ids = memberIds(group);
  await Trip.updateMany({ group: group._id }, { $set: { group: null } });
  await GroupMessage.deleteMany({ group: group._id });
  await Cost.deleteMany({ group: group._id });
  await Payment.deleteMany({ group: group._id });
  await Group.deleteOne({ _id: group._id });
  await notify(ids, "group_deleted", { actor, group: { _id: null, name: group.name } });
  return { deleted: true };
}

module.exports = {
  VOTE_DAYS,
  KINDS,
  GroupError,
  sameId,
  idOf,
  memberOf,
  roleOf,
  leads,
  leaderOf,
  newInviteCode,
  votesNeeded,
  addMember,
  removeMember,
  successor,
  voteState,
  tripVoteState,
  changeGroup,
  notify,
  leaderIds,
  memberIds,
  deleteGroup,
};
