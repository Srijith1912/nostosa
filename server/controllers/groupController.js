const mongoose = require("mongoose");
const Group = require("../models/Group");
const User = require("../models/User");
const Notification = require("../models/Notification");
const GroupMessage = require("../models/GroupMessage");
const Trip = require("../models/Trip");
const TripSuggestion = require("../models/TripSuggestion");
const { eitherBlocked, hiddenPeople } = require("../utils/safety");
const { directView } = require("./dmController");

// Once someone has dealt with a bell line, it stops looking new
const settled = (filter) => Notification.updateMany({ ...filter, read: false }, { $set: { read: true } }).catch(() => {});
const {
  VOTE_DAYS, KINDS, GroupError, sameId, idOf, memberOf, roleOf, leads, newInviteCode, votesNeeded,
  addMember, removeMember, voteState, changeGroup, notify, leaderIds, memberIds, deleteGroup,
} = require("../utils/groups");

// Groups (step 1 of roadmap 5): making them, finding them, joining, invites,
// approvals, co-leaders, leaving and the vote to delete. See models/Group.js.

const PERSON = "name username profilePicture";
const person = (u) =>
  u && u._id ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" } : null;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const cleanText = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const cleanPhoto = (v) => {
  if (typeof v !== "string") return undefined;
  const url = v.trim();
  if (!url) return "";
  return /^https:\/\/[^\s]{1,500}$/.test(url) ? url : null;
};

function fail(res, err, what) {
  if (err instanceof GroupError) return res.status(err.status).json({ success: false, message: err.message });
  console.error(`${what} error:`, err);
  return res.status(500).json({ success: false, message: "Something went wrong with the group. Try again." });
}

const validId = (id) => mongoose.isValidObjectId(id);

// Where the person stands with a group: "member" · "requested" · "invited" · null
function statusOf(group, me) {
  if (memberOf(group, me)) return "member";
  if (group.requests.some((r) => sameId(idOf(r.user), me))) return "requested";
  if (group.invites.some((i) => sameId(idOf(i.user), me))) return "invited";
  return null;
}

// The card for lists and the join page: no members list, no chat
// The chat list's preview of a message: who and what, in a few words
function lastLine(m, me) {
  if (!m) return null;
  let text = "";
  if (m.deleted) text = "Message deleted";
  else if (m.text) text = m.text.slice(0, 140);
  else if (m.photos?.length) text = m.photos.length === 1 ? "Sent a photo" : `Sent ${m.photos.length} photos`;
  else if (m.share) text = `Shared ${m.share.title}`;
  return { at: m.createdAt, text, by: person(m.user), mine: sameId(m.user?._id || m.user, me) };
}

// People waiting for a leader of yours, for the chat list's one line
function requestsFor(groups, me) {
  return groups
    .filter((g) => leads(roleOf(g, me)) && (g.requests || []).length)
    .map((g) => ({ id: g._id, name: g.name, count: g.requests.length }));
}

function summary(group, me) {
  const leader = group.members.find((m) => m.role === "leader");
  return {
    id: group._id,
    name: group.name,
    about: group.about || "",
    photo: group.photo || "",
    kind: group.kind,
    memberCount: group.members.length,
    leader: leader && leader.user && leader.user.name ? person(leader.user) : null,
    myRole: roleOf(group, me),
    myStatus: statusOf(group, me),
    lastActivityAt: group.lastActivityAt,
  };
}

// Everything a member sees
function detail(group, me) {
  const role = roleOf(group, me);
  const order = { leader: 0, coleader: 1, member: 2 };
  const members = group.members
    .filter((m) => m.user && m.user._id)
    .sort((a, b) => order[a.role] - order[b.role] || new Date(a.joinedAt) - new Date(b.joinedAt))
    .map((m) => ({ ...person(m.user), role: m.role, joinedAt: m.joinedAt }));
  const v = group.deleteVote;
  const out = {
    ...summary(group, me),
    archived: Boolean(group.members.find((m) => sameId(idOf(m.user), me))?.archived),
    createdAt: group.createdAt,
    inviteCode: group.inviteCode,
    editMode: group.editMode || "anyone",
    members,
    deleteVote: v
      ? {
          by: person(v.by) || { id: v.by },
          startedAt: v.startedAt,
          endsAt: v.endsAt,
          yes: v.yes.length,
          no: v.no.length,
          needed: votesNeeded(group),
          myVote: v.yes.some((id) => sameId(id, me)) ? "yes" : v.no.some((id) => sameId(id, me)) ? "no" : null,
        }
      : null,
  };
  // Leaders see who's waiting; everyone sees the invites they sent
  out.requests = leads(role)
    ? group.requests
        .filter((r) => r.user && r.user._id)
        .map((r) => ({ user: person(r.user), via: r.via, invitedBy: person(r.invitedBy), at: r.at }))
    : [];
  out.invites = group.invites
    .filter((i) => i.user && i.user._id && (leads(role) || sameId(idOf(i.invitedBy), me)))
    .map((i) => ({ user: person(i.user), invitedBy: person(i.invitedBy), at: i.at }));
  // Trips waiting to be linked: leaders see all, others their own
  out.linkRequests = (group.linkRequests || [])
    .filter((r) => r.trip && r.trip._id && r.by && r.by._id && (leads(role) || sameId(r.by._id, me)))
    .map((r) => ({ trip: tripCard(r.trip), by: person(r.by), at: r.at }));
  return out;
}

// A trip as a group's Trips list shows it
const TRIP_CARD = "title destination duration startDate endDate userId updatedAt version generatedItinerary.days.activities.imageQuery";
function tripCard(t, maker) {
  const firstStop = t.generatedItinerary?.days?.[0]?.activities?.[0];
  return {
    id: t._id,
    title: t.title || `Trip to ${t.destination}`,
    destination: t.destination,
    duration: t.duration,
    startDate: t.startDate,
    endDate: t.endDate,
    updatedAt: t.updatedAt,
    imageQuery: firstStop?.imageQuery || t.destination,
    madeBy: maker ? person(maker) : null,
  };
}

// The group's linked trips, newest first, for a member's view
async function withTrips(body, groupId) {
  const trips = await Trip.find({ group: groupId })
    .select(TRIP_CARD)
    .populate({ path: "userId", select: PERSON })
    .sort({ startDate: 1, createdAt: -1 })
    .lean();
  body.trips = trips.map((t) => tripCard(t, t.userId));
  return body;
}

const POPULATE = [
  { path: "members.user", select: PERSON },
  { path: "requests.user", select: PERSON },
  { path: "requests.invitedBy", select: PERSON },
  { path: "invites.user", select: PERSON },
  { path: "invites.invitedBy", select: PERSON },
  { path: "deleteVote.by", select: PERSON },
  { path: "linkRequests.trip", select: TRIP_CARD },
  { path: "linkRequests.by", select: PERSON },
];

const load = (id) => Group.findById(id).populate(POPULATE);

// A vote past its 7 days without enough yeses is dropped. One that passed
// waits for the leader to press Delete.
async function settle(group) {
  const state = voteState(group);
  if (state === "lapsed") {
    await Group.updateOne({ _id: group._id }, { $set: { deleteVote: null } });
    group.deleteVote = null;
  }
  return null;
}

// Answers with the group as the person now sees it
async function answer(res, groupId, me, extra = {}, status = 200) {
  const group = await load(groupId);
  if (!group) return res.status(200).json({ success: true, deleted: true, ...extra });
  const body = memberOf(group, me) ? await withTrips(detail(group, me), group._id) : summary(group, me);
  return res.status(status).json({ success: true, group: body, ...extra });
}

// ---- lists ----

// GET /api/groups/mine: the groups you're in, newest activity first, and the
// invites waiting for your answer
// Only messages after you cleared (or deleted) the chat count for you
const clearedFilter = (g, me) => {
  const at = g.members.find((m) => sameId(m.user?._id || m.user, me))?.clearedAt;
  return at ? { createdAt: { $gt: at } } : {};
};

exports.myGroups = async (req, res) => {
  try {
    const me = req.user.id;
    const [groups, invitedTo] = await Promise.all([
      Group.find({ "members.user": me })
        .sort({ lastActivityAt: -1 })
        .populate({ path: "members.user", select: PERSON })
        .limit(200),
      Group.find({ "invites.user": me })
        .populate({ path: "members.user", select: PERSON })
        .populate({ path: "invites.invitedBy", select: PERSON })
        .limit(50),
    ]);
    const invites = invitedTo.map((g) => ({
      ...summary(g, me),
      invitedBy: person(g.invites.find((i) => sameId(i.user, me))?.invitedBy),
    }));
    // For the chat list: each group's last message you can see, and how many
    // you haven't read (the chat's bell line counts them)
    const [lasts, unread] = await Promise.all([
      Promise.all(
        groups.map((g) =>
          GroupMessage.findOne({ group: g._id, hiddenFor: { $ne: me }, ...clearedFilter(g, me) })
            .sort({ _id: -1 })
            .select("user text photos share deleted createdAt")
            .populate({ path: "user", select: PERSON }),
        ),
      ),
      Notification.find({ user: me, type: "chat", read: false, group: { $in: groups.map((g) => g._id) } }).select("group data"),
    ]);
    const counts = new Map(unread.map((n) => [String(n.group), n.data?.count || 0]));
    // Direct chats sit in the same list, named after the other person; ones
    // you haven't said yes to yet are dmRequests, and chats with someone
    // blocked (either way) or banned are left out
    const hidden = new Set(await hiddenPeople(me));
    const list = [];
    const dmRequests = [];
    groups.forEach((g, i) => {
      const last = lastLine(lasts[i], me);
      const archived = Boolean(g.members.find((m) => sameId(m.user?._id || m.user, me))?.archived);
      if (g.kind !== "direct") return list.push({ ...summary(g, me), last, archived, unread: counts.get(String(g._id)) || 0 });
      const view = directView(g, me);
      if (!view.other || hidden.has(String(view.other.id))) return;
      const item = { id: g._id, kind: "direct", name: view.name, photo: view.photo, other: view.other, request: view.request, myRole: "member", memberCount: 2, lastActivityAt: g.lastActivityAt, last };
      if (view.request === "incoming") dmRequests.push(item);
      else if (last) list.push({ ...item, archived, unread: counts.get(String(g._id)) || 0 });
    });
    res.status(200).json({ success: true, groups: list, invites, requests: requestsFor(groups.filter((g) => g.kind !== "direct"), me), dmRequests: dmRequests.filter((d) => d.last) });
    // (a chat opened but never written in shows in neither list)
  } catch (err) {
    fail(res, err, "My groups");
  }
};

// GET /api/groups/find?q=: public and approval groups. Private ones never show.
exports.findGroups = async (req, res) => {
  try {
    const q = cleanText(req.query.q, 60) || "";
    const filter = { kind: { $in: ["public", "approval"] } };
    if (q) {
      const re = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: re }, { about: re }];
    }
    const groups = await Group.find(filter)
      .sort({ lastActivityAt: -1 })
      .limit(30)
      .populate({ path: "members.user", select: PERSON });
    res.status(200).json({ success: true, groups: groups.map((g) => summary(g, req.user.id)) });
  } catch (err) {
    fail(res, err, "Find groups");
  }
};

// GET /api/groups/link/:code: the group an invite link points to
exports.byLink = async (req, res) => {
  try {
    const code = String(req.params.code || "").slice(0, 20);
    const group = await Group.findOne({ inviteCode: code }).populate({ path: "members.user", select: PERSON });
    if (!group) {
      return res.status(404).json({ success: false, message: "This invite link doesn't work any more. Ask for a new one." });
    }
    res.status(200).json({ success: true, group: summary(group, req.user.id) });
  } catch (err) {
    fail(res, err, "Group by link");
  }
};

// ---- one group ----

// POST /api/groups: { name, about?, photo?, kind, tripId? } — you lead it.
// tripId ("Plan with friends" on a trip) links a trip you made straight away.
exports.createGroup = async (req, res) => {
  try {
    let trip = null;
    if (req.body.tripId) {
      trip = validId(req.body.tripId) ? await Trip.findById(req.body.tripId).select("userId group") : null;
      if (!trip || !sameId(trip.userId, req.user.id)) return res.status(404).json({ success: false, message: "Trip not found" });
      if (trip.group) return res.status(409).json({ success: false, message: "That trip is already in a group." });
    }
    const name = cleanText(req.body.name, 60);
    if (!name) return res.status(400).json({ success: false, message: "Give the group a name." });
    const kind = KINDS.includes(req.body.kind) ? req.body.kind : "private";
    const photo = cleanPhoto(req.body.photo);
    if (photo === null) return res.status(400).json({ success: false, message: "That photo link doesn't work." });
    const group = await Group.create({
      name,
      about: cleanText(req.body.about, 300) || "",
      photo: photo || "",
      kind,
      members: [{ user: req.user.id, role: "leader", joinedAt: new Date() }],
      inviteCode: newInviteCode(),
    });
    if (trip) await Trip.updateOne({ _id: trip._id, group: null }, { $set: { group: group._id } });
    return answer(res, group._id, req.user.id, {}, 201);
  } catch (err) {
    fail(res, err, "Create group");
  }
};

// GET /api/groups/:id[?code=]: members get everything; others get the card
// for a group they could join (a private one only with its link or an invite)
exports.getGroup = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ success: false, message: "Group not found" });
    const me = req.user.id;
    const group = await load(req.params.id);
    if (!group) return res.status(404).json({ success: false, message: "Group not found" });
    if (group.kind === "direct") {
      if (!memberOf(group, me)) return res.status(404).json({ success: false, message: "Chat not found" });
      return res.status(200).json({ success: true, group: directView(group, me) });
    }
    if (await settle(group)) {
      return res.status(404).json({ success: false, message: "This group was deleted." });
    }
    if (memberOf(group, me)) {
      return res.status(200).json({ success: true, group: await withTrips(detail(group, me), group._id) });
    }
    const allowed =
      group.kind !== "private" || statusOf(group, me) || (req.query.code && req.query.code === group.inviteCode);
    if (!allowed) return res.status(404).json({ success: false, message: "Group not found" });
    res.status(200).json({ success: true, group: summary(group, me) });
  } catch (err) {
    fail(res, err, "Get group");
  }
};

// PATCH /api/groups/:id: { name?, about?, photo?, kind? } — leader or co-leader
exports.updateGroup = async (req, res) => {
  try {
    const me = req.user.id;
    let accepted = [];
    await changeGroup(req.params.id, (group) => {
      if (!leads(roleOf(group, me))) throw new GroupError(403, "Only the leader and co-leaders can change the group.");
      const name = cleanText(req.body.name, 60);
      if (name !== undefined) {
        if (!name) throw new GroupError(400, "Give the group a name.");
        group.name = name;
      }
      const about = cleanText(req.body.about, 300);
      if (about !== undefined) group.about = about;
      const photo = cleanPhoto(req.body.photo);
      if (photo === null) throw new GroupError(400, "That photo link doesn't work.");
      if (photo !== undefined) group.photo = photo;
      if (req.body.editMode !== undefined) {
        if (!["leaders", "anyone"].includes(req.body.editMode)) throw new GroupError(400, "Pick who can edit the trips.");
        group.editMode = req.body.editMode;
      }
      if (req.body.kind !== undefined) {
        if (!KINDS.includes(req.body.kind)) throw new GroupError(400, "Pick public, approval or private.");
        group.kind = req.body.kind;
        // A public group has nobody waiting: everyone who asked is in
        if (group.kind === "public") {
          accepted = group.requests.map((r) => r.user);
          accepted.forEach((u) => addMember(group, u));
        }
      }
      return { after: (g) => notify(accepted, "join_accepted", { actor: me, group: g }) };
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Update group");
  }
};

// POST /api/groups/:id/join { code? }
// public: you're in · approval: you wait for a leader · private: needs the
// link's code, then you wait. An invite from a leader lets you straight in.
exports.joinGroup = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ success: false, message: "Group not found" });
    const me = req.user.id;
    const code = typeof req.body.code === "string" ? req.body.code : "";
    // Not into a group whose leader you've blocked, or who blocked you
    const leaderOf = await Group.findById(req.params.id).select("members").lean();
    const leaderId = leaderOf?.members.find((m) => m.role === "leader")?.user;
    if (leaderId && !sameId(leaderId, me) && (await eitherBlocked(me, leaderId))) {
      return res.status(403).json({ success: false, message: "You can't join this group." });
    }
    let outcome = "joined";
    await changeGroup(req.params.id, (group) => {
      if (memberOf(group, me)) {
        outcome = "joined";
        return {};
      }
      const withLink = code && code === group.inviteCode;
      if (group.kind === "private" && !withLink && !statusOf(group, me)) throw new GroupError(404, "Group not found");
      const invite = group.invites.find((i) => sameId(i.user, me));
      const leaderInvite = invite && leads(roleOf(group, invite.invitedBy));
      if (group.kind === "public" || leaderInvite) {
        addMember(group, me);
        outcome = "joined";
        return {};
      }
      if (group.requests.some((r) => sameId(r.user, me))) {
        outcome = "requested";
        return {};
      }
      const via = invite ? "invite" : withLink ? "link" : "request";
      group.requests.push({
        user: me,
        via,
        invitedBy: invite ? invite.invitedBy : null,
        at: new Date(),
      });
      group.invites = group.invites.filter((i) => !sameId(i.user, me));
      outcome = "requested";
      return { after: (g) => notify(leaderIds(g), "join_request", { actor: me, group: g, data: { via } }) };
    });
    await settled({ user: me, group: req.params.id, type: "group_invite" });
    return answer(res, req.params.id, me, { outcome });
  } catch (err) {
    fail(res, err, "Join group");
  }
};

// DELETE /api/groups/:id/join: take back your request
exports.cancelRequest = async (req, res) => {
  try {
    const me = req.user.id;
    await changeGroup(req.params.id, (group) => {
      group.requests = group.requests.filter((r) => !sameId(r.user, me));
      return {};
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Cancel request");
  }
};

// POST /api/groups/:id/leave. A leaving leader hands over (utils/groups.js
// successor); the last person out deletes the group.
exports.leaveGroup = async (req, res) => {
  try {
    const me = req.user.id;
    const result = await changeGroup(req.params.id, async (group) => {
      if (!memberOf(group, me)) throw new GroupError(400, "You're not in this group.");
      const { newLeader } = removeMember(group, me);
      if (!group.members.length) return deleteGroup(group, me);
      return { after: (g) => newLeader && notify(newLeader.user, "new_leader", { actor: me, group: g }) };
    });
    res.status(200).json({ success: true, left: true, deleted: Boolean(result.deleted) });
  } catch (err) {
    fail(res, err, "Leave group");
  }
};

// ---- invites and requests ----

// POST /api/groups/:id/invites { userId } — any member invites someone; they
// see it in their bell and join only if they accept
exports.invite = async (req, res) => {
  try {
    const me = req.user.id;
    const { userId } = req.body;
    if (!validId(userId)) return res.status(400).json({ success: false, message: "Pick someone to invite." });
    const target = await User.findById(userId).select("_id");
    if (!target) return res.status(404).json({ success: false, message: "We couldn't find that person." });
    if (await eitherBlocked(me, userId)) return res.status(403).json({ success: false, message: "You can't invite this person." });
    let message = "Invite sent.";
    await changeGroup(req.params.id, (group) => {
      const role = roleOf(group, me);
      if (!role) throw new GroupError(403, "Only people in the group can invite.");
      if (memberOf(group, userId)) throw new GroupError(409, "They're already in the group.");
      // They asked already: a leader's invite is a yes
      if (group.requests.some((r) => sameId(r.user, userId))) {
        if (leads(role)) {
          addMember(group, userId);
          message = "They'd asked to join, so they're in now.";
          return { after: (g) => notify(userId, "join_accepted", { actor: me, group: g }) };
        }
        throw new GroupError(409, "They've already asked to join. A leader will answer.");
      }
      if (group.invites.some((i) => sameId(i.user, userId))) throw new GroupError(409, "They're already invited.");
      group.invites.push({ user: userId, invitedBy: me, at: new Date() });
      return { after: (g) => notify(userId, "group_invite", { actor: me, group: g }) };
    });
    return answer(res, req.params.id, me, { message });
  } catch (err) {
    fail(res, err, "Invite");
  }
};

// DELETE /api/groups/:id/invites/:userId — whoever sent it, or a leader
exports.cancelInvite = async (req, res) => {
  try {
    const me = req.user.id;
    await changeGroup(req.params.id, (group) => {
      const invite = group.invites.find((i) => sameId(i.user, req.params.userId));
      if (!invite) return {};
      if (!sameId(invite.invitedBy, me) && !leads(roleOf(group, me))) {
        throw new GroupError(403, "Only whoever sent the invite, or a leader, can take it back.");
      }
      group.invites = group.invites.filter((i) => !sameId(i.user, req.params.userId));
      return {};
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Cancel invite");
  }
};

// POST /api/groups/:id/invites/respond { accept } — the invited person answers.
// From a leader (or into a public group) that's you in; from a member, a
// leader says yes too.
exports.respondToInvite = async (req, res) => {
  try {
    const me = req.user.id;
    const accept = req.body.accept === true;
    let outcome = "declined";
    await changeGroup(req.params.id, (group) => {
      const invite = group.invites.find((i) => sameId(i.user, me));
      if (!invite) {
        if (memberOf(group, me)) {
          outcome = "joined";
          return {};
        }
        throw new GroupError(404, "That invite isn't there any more.");
      }
      group.invites = group.invites.filter((i) => !sameId(i.user, me));
      if (!accept) return {};
      if (group.kind === "public" || leads(roleOf(group, invite.invitedBy))) {
        addMember(group, me);
        outcome = "joined";
        return {};
      }
      group.requests.push({ user: me, via: "invite", invitedBy: invite.invitedBy, at: new Date() });
      outcome = "requested";
      return { after: (g) => notify(leaderIds(g), "join_request", { actor: me, group: g, data: { via: "invite" } }) };
    });
    await settled({ user: me, group: req.params.id, type: "group_invite" });
    return answer(res, req.params.id, me, { outcome });
  } catch (err) {
    fail(res, err, "Answer invite");
  }
};

// POST /api/groups/:id/requests/:userId { accept } — leader or co-leader
exports.decideRequest = async (req, res) => {
  try {
    const me = req.user.id;
    const { userId } = req.params;
    const accept = req.body.accept === true;
    await changeGroup(req.params.id, (group) => {
      if (!leads(roleOf(group, me))) throw new GroupError(403, "Only the leader and co-leaders can answer requests.");
      if (!group.requests.some((r) => sameId(r.user, userId))) {
        if (memberOf(group, userId)) return {};
        throw new GroupError(404, "That request isn't there any more.");
      }
      if (!accept) {
        group.requests = group.requests.filter((r) => !sameId(r.user, userId));
        return {};
      }
      addMember(group, userId);
      return { after: (g) => notify(userId, "join_accepted", { actor: me, group: g }) };
    });
    await settled({ group: req.params.id, type: "join_request", actor: userId });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Answer request");
  }
};

// POST /api/groups/:id/link — a new invite link; the old one stops working
exports.newLink = async (req, res) => {
  try {
    const me = req.user.id;
    await changeGroup(req.params.id, (group) => {
      if (!leads(roleOf(group, me))) throw new GroupError(403, "Only the leader and co-leaders can make a new link.");
      group.inviteCode = newInviteCode();
      return {};
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "New link");
  }
};

// ---- people ----

// PATCH /api/groups/:id/members/:userId { role: "coleader" | "member" } — the leader
exports.setRole = async (req, res) => {
  try {
    const me = req.user.id;
    const { userId } = req.params;
    const role = req.body.role;
    if (!["coleader", "member"].includes(role)) return res.status(400).json({ success: false, message: "Pick co-leader or member." });
    await changeGroup(req.params.id, (group) => {
      if (roleOf(group, me) !== "leader") throw new GroupError(403, "Only the leader can choose co-leaders.");
      const target = memberOf(group, userId);
      if (!target) throw new GroupError(404, "They're not in the group.");
      if (target.role === "leader") throw new GroupError(400, "That's you.");
      if (target.role === role) return {};
      target.role = role;
      return { after: (g) => role === "coleader" && notify(userId, "made_coleader", { actor: me, group: g }) };
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Set role");
  }
};

// DELETE /api/groups/:id/members/:userId — the leader removes anyone; a
// co-leader removes members
exports.removeFromGroup = async (req, res) => {
  try {
    const me = req.user.id;
    const { userId } = req.params;
    const result = await changeGroup(req.params.id, (group) => {
      const mine = roleOf(group, me);
      const theirs = roleOf(group, userId);
      if (!theirs) throw new GroupError(404, "They're not in the group.");
      if (sameId(me, userId)) throw new GroupError(400, "Use Leave group to leave.");
      if (!(mine === "leader" || (mine === "coleader" && theirs === "member"))) {
        throw new GroupError(403, "You can't remove them.");
      }
      removeMember(group, userId);
      return { after: (g) => notify(userId, "removed", { actor: me, group: g }) };
    });
    if (result.deleted) return res.status(200).json({ success: true, deleted: true });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Remove member");
  }
};

// ---- the vote to delete ----

// POST /api/groups/:id/delete-vote — the leader proposes it, voting yes
exports.startDeleteVote = async (req, res) => {
  try {
    const me = req.user.id;
    const result = await changeGroup(req.params.id, (group) => {
      if (roleOf(group, me) !== "leader") throw new GroupError(403, "Only the leader can propose deleting the group.");
      if (voteState(group) === "open") throw new GroupError(409, "There's already a vote going.");
      group.deleteVote = {
        by: me,
        startedAt: new Date(),
        endsAt: new Date(Date.now() + VOTE_DAYS * 24 * 60 * 60 * 1000),
        yes: [me],
        no: [],
      };
      return { after: (g) => notify(memberIds(g), "delete_vote", { actor: me, group: g }) };
    });
    if (result.deleted) return res.status(200).json({ success: true, deleted: true });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Start vote");
  }
};

// DELETE /api/groups/:id/delete-vote — the leader calls it off
exports.cancelDeleteVote = async (req, res) => {
  try {
    const me = req.user.id;
    await changeGroup(req.params.id, (group) => {
      if (roleOf(group, me) !== "leader") throw new GroupError(403, "Only the leader can call off the vote.");
      group.deleteVote = null;
      return {};
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Cancel vote");
  }
};

// POST /api/groups/:id/delete-vote/ballot { yes } — any member; you can change your mind
exports.castBallot = async (req, res) => {
  try {
    const me = req.user.id;
    const yes = req.body.yes === true;
    const result = await changeGroup(req.params.id, (group) => {
      if (!memberOf(group, me)) throw new GroupError(403, "Only people in the group can vote.");
      const state = voteState(group);
      if (!state || state === "lapsed") {
        group.deleteVote = null;
        throw new GroupError(409, "That vote has ended.");
      }
      const v = group.deleteVote;
      v.yes = v.yes.filter((id) => !sameId(id, me));
      v.no = v.no.filter((id) => !sameId(id, me));
      (yes ? v.yes : v.no).push(me);
      // Enough yeses: the leader hears it's theirs to finish
      if (state !== "passed" && voteState(group) === "passed") {
        return { after: (g) => notify(leaderIds(g).filter((u) => roleOf(g, u) === "leader"), "delete_vote_passed", { actor: me, group: g }) };
      }
      return {};
    });
    if (result.deleted) return res.status(200).json({ success: true, deleted: true });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Vote");
  }
};

// POST /api/groups/:id/delete-vote/confirm — once more than half said yes,
// the leader deletes the group
exports.confirmDelete = async (req, res) => {
  try {
    const me = req.user.id;
    const result = await changeGroup(req.params.id, (group) => {
      if (roleOf(group, me) !== "leader") throw new GroupError(403, "Only the leader can delete the group.");
      if (voteState(group) !== "passed") throw new GroupError(409, "The vote hasn't passed yet.");
      return deleteGroup(group, me);
    });
    if (result.deleted) return res.status(200).json({ success: true, deleted: true });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Delete group");
  }
};

// ---- linked trips (step 2) ----

const tripData = (trip) => ({ trip: String(trip._id), tripTitle: trip.title || trip.destination });

// Links a trip to a group if it's still free. false when someone beat us to it.
async function linkTrip(tripId, makerId, groupId) {
  // (already in this group counts: changeGroup may run this twice)
  const r = await Trip.updateOne({ _id: tripId, userId: makerId, group: { $in: [null, groupId] } }, { $set: { group: groupId } });
  return r.matchedCount === 1;
}

// POST /api/groups/:id/trips { tripId } — a member links a trip they made.
// A leader's goes straight in; anyone else's waits for a leader.
exports.linkTripToGroup = async (req, res) => {
  try {
    const me = req.user.id;
    const trip = validId(req.body.tripId) ? await Trip.findById(req.body.tripId).select("userId group title destination") : null;
    if (!trip || !sameId(trip.userId, me)) return res.status(404).json({ success: false, message: "You can only link a trip you made." });
    if (trip.group) {
      const here = sameId(trip.group, req.params.id);
      return res.status(409).json({ success: false, message: here ? "That trip is already in this group." : "That trip is already in another group." });
    }
    let outcome = "linked";
    await changeGroup(req.params.id, async (group) => {
      const role = roleOf(group, me);
      if (!role) throw new GroupError(403, "Only people in the group can add trips.");
      group.lastActivityAt = new Date();
      if (leads(role)) {
        if (!(await linkTrip(trip._id, me, group._id))) throw new GroupError(409, "That trip is already in a group.");
        group.linkRequests = group.linkRequests.filter((r) => !sameId(idOf(r.trip), trip._id));
        outcome = "linked";
        return { after: (g) => notify(memberIds(g), "trip_linked", { actor: me, group: g, data: tripData(trip) }) };
      }
      outcome = "requested";
      if (group.linkRequests.some((r) => sameId(idOf(r.trip), trip._id))) return {};
      group.linkRequests.push({ trip: trip._id, by: me, at: new Date() });
      return { after: (g) => notify(leaderIds(g), "link_request", { actor: me, group: g, data: tripData(trip) }) };
    });
    return answer(res, req.params.id, me, { outcome });
  } catch (err) {
    fail(res, err, "Link trip");
  }
};

// POST /api/groups/:id/trips/:tripId/decide { accept } — a leader or co-leader
exports.decideLink = async (req, res) => {
  try {
    const me = req.user.id;
    const accept = req.body.accept === true;
    await changeGroup(req.params.id, async (group) => {
      if (!leads(roleOf(group, me))) throw new GroupError(403, "Only the leader and co-leaders can add trips.");
      const r = group.linkRequests.find((x) => sameId(idOf(x.trip), req.params.tripId));
      if (!r) throw new GroupError(404, "That request isn't there any more.");
      group.linkRequests = group.linkRequests.filter((x) => x !== r);
      const trip = await Trip.findById(r.trip).select("title destination");
      if (!trip) return {};
      const by = idOf(r.by);
      if (accept) {
        // They might have left, or put the trip in another group meanwhile
        if (!memberOf(group, by)) throw new GroupError(409, "They're not in the group any more.");
        if (!(await linkTrip(trip._id, by, group._id))) {
          await Group.updateOne({ _id: group._id }, { $pull: { linkRequests: { trip: trip._id } } });
          throw new GroupError(409, "That trip is in another group now, or it was deleted.");
        }
        group.lastActivityAt = new Date();
      }
      return {
        after: async (g) => {
          await settled({ type: "link_request", group: g._id, "data.trip": String(trip._id) });
          await notify(by, accept ? "link_accepted" : "link_declined", { actor: me, group: g, data: tripData(trip) });
          if (accept) {
            await notify(memberIds(g).filter((u) => !sameId(u, by)), "trip_linked", { actor: by, group: g, data: tripData(trip) });
          }
        },
      };
    });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Decide link");
  }
};

// DELETE /api/groups/:id/trips/:tripId/request — the person who asked takes it back
exports.cancelLinkRequest = async (req, res) => {
  try {
    const me = req.user.id;
    await changeGroup(req.params.id, (group) => {
      group.linkRequests = group.linkRequests.filter(
        (x) => !(sameId(idOf(x.trip), req.params.tripId) && sameId(idOf(x.by), me)),
      );
      return {};
    });
    await settled({ type: "link_request", group: req.params.id, "data.trip": String(req.params.tripId) });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Cancel link request");
  }
};

// Clears what a group kept about one of its trips (requests, suggestions)
async function forgetTrip(groupId, tripId) {
  await Group.updateOne({ _id: groupId }, { $pull: { linkRequests: { trip: tripId } } });
  await TripSuggestion.deleteMany({ trip: tripId });
}

// DELETE /api/groups/:id/trips/:tripId — a leader or co-leader unlinks it; it
// goes back to the person who made it, who keeps it
exports.unlinkTrip = async (req, res) => {
  try {
    const me = req.user.id;
    if (!validId(req.params.tripId)) return res.status(404).json({ success: false, message: "Trip not found" });
    const group = await Group.findById(req.params.id).select("name members");
    if (!group) return res.status(404).json({ success: false, message: "Group not found" });
    if (!leads(roleOf(group, me))) {
      return res.status(403).json({ success: false, message: "Only the leader and co-leaders can unlink trips." });
    }
    const trip = await Trip.findOneAndUpdate({ _id: req.params.tripId, group: group._id }, { $set: { group: null } });
    if (!trip) return res.status(404).json({ success: false, message: "That trip isn't in this group." });
    await forgetTrip(group._id, trip._id);
    await notify(trip.userId, "trip_unlinked", { actor: me, group, data: tripData(trip) });
    return answer(res, req.params.id, me);
  } catch (err) {
    fail(res, err, "Unlink trip");
  }
};
