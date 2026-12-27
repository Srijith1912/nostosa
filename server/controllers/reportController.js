const mongoose = require("mongoose");
const Report = require("../models/Report");
const Post = require("../models/Post");
const User = require("../models/User");
const Group = require("../models/Group");
const GroupMessage = require("../models/GroupMessage");
const { memberOf, notify, deleteGroup } = require("../utils/groups");
const { isAdmin } = require("../utils/safety");

// Report and block: anyone reports a post, a comment, a person, a chat
// message or a group; one report each per person. A post hides itself from
// everyone but its author after 3 open reports. The admin (ADMIN_USERNAMES)
// answers each one on the Reports page: keep it (a hidden post shows again),
// remove it (its author gets a bell line as a warning), or ban the account
// (they can't log in, their posts stop showing). Removing a group deletes it.

const HIDE_AFTER = 3;
const validId = (x) => mongoose.isValidObjectId(x);
const str = (x) => String(x?._id || x);
const cut = (s, n = 300) => (typeof s === "string" ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : "");

class ReportError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function fail(res, err, what) {
  if (err instanceof ReportError) return res.status(err.status).json({ success: false, message: err.message });
  console.error(`${what} error:`, err);
  return res.status(500).json({ success: false, message: "Something went wrong. Try again." });
}

// What's being reported, checked: who made it, what it says, and that the
// reporter can see it. { owner, parent, preview }
async function findTarget(kind, id, parentId, me) {
  if (!validId(id)) throw new ReportError(404, "We couldn't find that.");
  if (kind === "post") {
    const post = await Post.findById(id).select("userId caption images imageUrl destinationTag removedAt").lean();
    if (!post || post.removedAt) throw new ReportError(404, "We couldn't find that post.");
    return { owner: post.userId, preview: { text: cut(post.caption), image: post.images?.[0] || post.imageUrl || "", where: post.destinationTag || "" } };
  }
  if (kind === "comment") {
    if (!validId(parentId)) throw new ReportError(404, "We couldn't find that comment.");
    const post = await Post.findById(parentId).select("comments removedAt").lean();
    const c = post && !post.removedAt ? post.comments.find((x) => str(x._id) === String(id)) : null;
    if (!c) throw new ReportError(404, "We couldn't find that comment.");
    return { owner: c.userId, parent: post._id, preview: { text: cut(c.text) } };
  }
  if (kind === "user") {
    const u = await User.findById(id).select("name username profilePicture bio").lean();
    if (!u) throw new ReportError(404, "We couldn't find that person.");
    return { owner: u._id, preview: { title: u.name, text: cut(u.bio || ""), image: u.profilePicture || "", where: u.username ? `@${u.username}` : "" } };
  }
  if (kind === "message") {
    const m = await GroupMessage.findById(id).select("group user text photos deleted").lean();
    if (!m || m.deleted) throw new ReportError(404, "We couldn't find that message.");
    const group = await Group.findById(m.group).select("name members").lean();
    if (!group || !memberOf(group, me)) throw new ReportError(404, "We couldn't find that message.");
    return { owner: m.user, parent: group._id, preview: { text: cut(m.text), image: m.photos?.[0] || "", where: group.name } };
  }
  if (kind === "group") {
    const group = await Group.findById(id).select("name about kind members").lean();
    if (!group || (group.kind === "private" && !memberOf(group, me))) throw new ReportError(404, "We couldn't find that group.");
    const leader = group.members.find((m) => m.role === "leader");
    if (!leader) throw new ReportError(404, "We couldn't find that group.");
    return { owner: leader.user, preview: { title: group.name, text: cut(group.about || "") } };
  }
  throw new ReportError(400, "That can't be reported.");
}

// POST /api/reports { kind, id, parent?, reason, note? }
exports.createReport = async (req, res) => {
  try {
    const me = req.user.id;
    const { kind, id, parent, reason } = req.body || {};
    if (!Report.KINDS.includes(kind)) throw new ReportError(400, "That can't be reported.");
    if (!Report.REASONS.includes(reason)) throw new ReportError(400, "Pick a reason.");
    const note = cut(typeof req.body.note === "string" ? req.body.note.trim() : "", 500);
    const t = await findTarget(kind, id, parent, me);
    if (str(t.owner) === String(me) && kind !== "group") throw new ReportError(400, "You can't report your own.");

    const already = await Report.exists({ kind, target: id, reporter: me });
    if (already) return res.status(200).json({ success: true, already: true });
    await Report.create({ kind, target: id, parent: t.parent || null, owner: t.owner, reporter: me, reason, note, preview: t.preview });

    // Enough open reports hide a post until the admin answers
    let hidden = false;
    if (kind === "post") {
      const open = await Report.countDocuments({ kind, target: id, status: "open" });
      if (open >= HIDE_AFTER) {
        await Post.updateOne({ _id: id, hiddenAt: null }, { $set: { hiddenAt: new Date() } });
        hidden = true;
      }
    }
    res.status(201).json({ success: true, hidden });
  } catch (err) {
    fail(res, err, "Report");
  }
};

async function needAdmin(req) {
  if (!(await isAdmin(req.user.id))) throw new ReportError(403, "Only the admin can see reports.");
}

// GET /api/reports?tab=waiting|hidden|done — one entry per reported thing
exports.listReports = async (req, res) => {
  try {
    await needAdmin(req);
    const tab = ["waiting", "hidden", "done"].includes(req.query.tab) ? req.query.tab : "waiting";
    const open = tab !== "done";
    const reports = await Report.find(open ? { status: "open" } : { status: { $ne: "open" } })
      .sort({ createdAt: -1 })
      .limit(open ? 1000 : 300)
      .lean();

    const by = new Map();
    for (const r of reports) {
      const key = `${r.kind}:${r.target}`;
      if (!by.has(key)) {
        by.set(key, { kind: r.kind, target: r.target, parent: r.parent, owner: r.owner, preview: r.preview, reasons: {}, notes: [], count: 0, first: r.createdAt, last: r.createdAt, status: r.status, decidedAt: r.decidedAt });
      }
      const e = by.get(key);
      e.count += 1;
      e.reasons[r.reason] = (e.reasons[r.reason] || 0) + 1;
      if (r.note) e.notes.push(r.note);
      if (r.createdAt < e.first) e.first = r.createdAt;
    }
    let items = [...by.values()];

    // Which reported posts are hidden right now
    const postIds = items.filter((e) => e.kind === "post").map((e) => e.target);
    const hiddenPosts = new Set((await Post.find({ _id: { $in: postIds }, hiddenAt: { $ne: null } }).select("_id").lean()).map((p) => str(p._id)));
    items.forEach((e) => {
      e.hidden = e.kind === "post" && hiddenPosts.has(str(e.target));
    });
    if (tab === "hidden") items = items.filter((e) => e.hidden);

    // The owners, and what's happened with their things before
    const owners = [...new Set(items.map((e) => str(e.owner)))];
    const [users, history] = await Promise.all([
      User.find({ _id: { $in: owners } }).select("name username profilePicture createdAt bannedAt").lean(),
      Report.aggregate([
        { $match: { owner: { $in: owners.map((o) => new mongoose.Types.ObjectId(o)) } } },
        { $group: { _id: { owner: "$owner", kind: "$kind", target: "$target" }, removed: { $max: { $cond: [{ $in: ["$status", ["removed", "banned"]] }, 1, 0] } } } },
        { $group: { _id: "$_id.owner", things: { $sum: 1 }, removed: { $sum: "$removed" } } },
      ]),
    ]);
    const userOf = new Map(users.map((u) => [str(u._id), u]));
    const historyOf = new Map(history.map((h) => [str(h._id), h]));
    const postCounts = new Map(
      (await Post.aggregate([{ $match: { userId: { $in: owners.map((o) => new mongoose.Types.ObjectId(o)) } } }, { $group: { _id: "$userId", n: { $sum: 1 } } }])).map((p) => [str(p._id), p.n]),
    );

    res.status(200).json({
      success: true,
      items: items.map((e) => {
        const u = userOf.get(str(e.owner));
        const h = historyOf.get(str(e.owner));
        return {
          ...e,
          owner: u
            ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "", joined: u.createdAt, banned: Boolean(u.bannedAt), posts: postCounts.get(str(u._id)) || 0 }
            : { id: e.owner, name: "A deleted account", username: "", banned: false, posts: 0 },
          // Other things of theirs that were reported, and how many came down
          earlier: { reported: Math.max(0, (h?.things || 1) - 1), removed: Math.max(0, (h?.removed || 0) - (["removed", "banned"].includes(e.status) ? 1 : 0)) },
        };
      }),
      counts: {
        waiting: new Set((await Report.find({ status: "open" }).select("kind target").lean()).map((r) => `${r.kind}:${r.target}`)).size,
        hidden: await Post.countDocuments({ hiddenAt: { $ne: null }, removedAt: null }),
      },
    });
  } catch (err) {
    fail(res, err, "List reports");
  }
};

// Takes the reported thing down and warns whoever made it
async function removeTarget(kind, target, parent, owner) {
  if (kind === "post") {
    const post = await Post.findOneAndUpdate({ _id: target }, { $set: { removedAt: new Date(), hiddenAt: null } }).select("caption").lean();
    if (post) await notify(owner, "post_removed", { data: { text: cut(post.caption, 80) } });
  } else if (kind === "comment") {
    const post = await Post.findById(parent);
    const c = post?.comments.id(target);
    if (c) {
      const text = c.text;
      c.deleteOne();
      await post.save();
      await notify(owner, "comment_removed", { data: { text: cut(text, 80) } });
    }
  } else if (kind === "message") {
    const m = await GroupMessage.findOneAndUpdate(
      { _id: target, deleted: { $ne: true } },
      { $set: { deleted: true, deletedBy: "admin", text: "", photos: [], share: null } },
    ).lean();
    if (m) {
      const group = await Group.findById(m.group).select("name").lean();
      await notify(owner, "message_removed", { group: group ? { _id: group._id, name: group.name } : null, data: { text: cut(m.text, 80) } });
    }
  } else if (kind === "group") {
    const group = await Group.findById(target);
    if (group) {
      await notify(owner, "group_removed", { data: { name: group.name } });
      await deleteGroup(group, null);
    }
  }
}

// POST /api/reports/decide { kind, target, action: keep | remove | ban | unban }
exports.decide = async (req, res) => {
  try {
    await needAdmin(req);
    const me = req.user.id;
    const { kind, target, action } = req.body || {};
    if (!Report.KINDS.includes(kind) || !validId(target)) throw new ReportError(400, "Pick a report.");
    if (!["keep", "remove", "ban", "unban"].includes(action)) throw new ReportError(400, "Pick what to do.");
    const one = await Report.findOne({ kind, target }).sort({ createdAt: -1 }).lean();
    if (!one) throw new ReportError(404, "We couldn't find that report.");
    const owner = one.owner;

    if (action === "unban") {
      await User.updateOne({ _id: owner }, { $set: { bannedAt: null } });
      return res.status(200).json({ success: true, message: "Unbanned. They can log in again." });
    }
    if (action === "remove" && kind === "user") throw new ReportError(400, "A person can be kept or banned.");
    if (action === "ban" && String(owner) === String(me)) throw new ReportError(400, "You can't ban yourself.");

    if (action === "keep") {
      if (kind === "post") await Post.updateOne({ _id: target }, { $set: { hiddenAt: null } });
    } else {
      if (kind !== "user") await removeTarget(kind, target, one.parent, owner);
      if (action === "ban") {
        // Logs them out everywhere, too
        await User.updateOne({ _id: owner }, { $set: { bannedAt: new Date(), sessionsFrom: new Date() } });
      }
    }
    const status = action === "keep" ? "kept" : action === "ban" ? "banned" : "removed";
    await Report.updateMany({ kind, target, status: "open" }, { $set: { status, decidedBy: me, decidedAt: new Date() } });
    const said = { keep: "Kept. It shows again.", remove: "Removed. They've been told.", ban: "Banned. They can't log in now." };
    res.status(200).json({ success: true, message: said[action] });
  } catch (err) {
    fail(res, err, "Decide report");
  }
};
