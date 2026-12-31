// A person's own account: a copy of their data, and deleting the account.

const { removeChats } = require("./dmController");
const LiveLocation = require("../models/LiveLocation");
const Story = require("../models/Story");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Trip = require("../models/Trip");
const Post = require("../models/Post");
const Group = require("../models/Group");
const TripChange = require("../models/TripChange");
const GroupMessage = require("../models/GroupMessage");
const Cost = require("../models/Cost");
const TripNote = require("../models/TripNote");
const TripSuggestion = require("../models/TripSuggestion");
const PackItem = require("../models/PackItem");
const TripPhoto = require("../models/TripPhoto");
const Report = require("../models/Report");
const { changeGroup, deleteGroup, notify, removeMember } = require("../utils/groups");
const { forgetPerson } = require("./notificationController");

// Drops Mongo's bookkeeping (__v) and turns ids into plain strings
const clean = (value) => JSON.parse(JSON.stringify(value, (key, v) => (key === "__v" ? undefined : v)));

// GET /api/auth/me/export: everything Nostosa keeps about you, as a JSON file
exports.exportMyData = async (req, res) => {
  try {
    const me = req.user.id;
    const user = await User.findById(me).populate("followers following", "name").lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const [trips, posts, commentedOn, liked, groups, messages, costs, notes, packItems, albumPhotos] = await Promise.all([
      Trip.find({ userId: me }).sort({ createdAt: 1 }).lean(),
      Post.find({ userId: me }).sort({ createdAt: 1 }).lean(),
      Post.find({ userId: { $ne: me }, "comments.userId": me }, { comments: 1 }).lean(),
      Post.find({ likes: me }, { _id: 1 }).lean(),
      Group.find({ "members.user": me }, { name: 1, kind: 1, members: 1 }).lean(),
      GroupMessage.find({ user: me, deleted: false }, { group: 1, text: 1, photos: 1, share: 1, createdAt: 1 }).sort({ _id: 1 }).lean(),
      Cost.find({ $or: [{ paidBy: me }, { "people.user": me }, { addedBy: me }] }).sort({ date: 1 }).lean(),
      TripNote.find({ user: me }, { trip: 1, text: 1, updatedAt: 1 }).lean(),
      PackItem.find({ $or: [{ addedBy: me }, { claimedBy: me }] }, { trip: 1, text: 1, addedBy: 1, claimedBy: 1 }).lean(),
      TripPhoto.find({ user: me }, { trip: 1, url: 1, day: 1, takenOn: 1, createdAt: 1 }).sort({ createdAt: 1 }).lean(),
    ]);

    const data = {
      exportedAt: new Date().toISOString(),
      about:
        "Everything Nostosa keeps about your account. Packing ticks, theme and other display choices are kept in your browser, not by Nostosa, so they aren't in here.",
      account: {
        id: user._id,
        name: user.name,
        username: user.username || "",
        email: user.email,
        bio: user.bio || "",
        homeCountry: user.homeCountry || "",
        travelInterests: user.travelInterests || [],
        profilePicture: user.profilePicture || "",
        signIn: [user.password && "email and password", user.googleId && "Google"].filter(Boolean),
        joined: user.createdAt,
      },
      voyagers: {
        youFollow: (user.following || []).map((u) => ({ id: u._id, name: u.name })),
        followYou: (user.followers || []).map((u) => ({ id: u._id, name: u.name })),
      },
      savedPosts: user.savedPosts || [],
      likedPosts: liked.map((p) => p._id),
      trips,
      posts,
      groups: groups.map((g) => {
        const mine = g.members.find((m) => String(m.user) === String(me));
        return { id: g._id, name: g.name, kind: g.kind, yourRole: mine?.role, joined: mine?.joinedAt };
      }),
      groupCostsYouAreIn: costs.map((c) => ({
        group: c.group,
        trip: c.trip,
        what: c.title,
        date: c.date,
        amount: c.amount,
        currency: c.currency,
        note: "Amounts are in minor units (cents).",
        youPaid: String(c.paidBy) === String(me),
        yourPart: c.people.find((p) => String(p.user) === String(me))?.owe ?? 0,
        inCurrency: c.homeCurrency,
      })),
      yourNotesOnGroupTrips: notes.map((n) => ({ trip: n.trip, notes: n.text, updated: n.updatedAt })),
      sharedPackingItems: packItems.map((i) => ({
        trip: i.trip,
        item: i.text,
        youAddedIt: String(i.addedBy) === String(me),
        youBringIt: String(i.claimedBy) === String(me),
      })),
      yourAlbumPhotos: albumPhotos.map((p) => ({ trip: p.trip, photo: p.url, day: p.day == null ? null : p.day + 1, taken: p.takenOn || undefined, added: p.createdAt })),
      yourGroupMessages: messages.map((m) => ({ group: m.group, at: m.createdAt, text: m.text, photos: m.photos, shared: m.share?.title || undefined })),
      yourCommentsOnOtherPosts: commentedOn.flatMap((p) =>
        p.comments
          .filter((c) => String(c.userId) === String(me))
          .map((c) => ({ post: p._id, text: c.text, at: c.createdAt })),
      ),
    };

    const day = new Date().toISOString().slice(0, 10);
    res.set("Content-Disposition", `attachment; filename="nostosa-data-${day}.json"`);
    res.set("Cache-Control", "no-store");
    return res.status(200).json(clean(data));
  } catch (error) {
    console.error("Export data error:", error);
    return res.status(500).json({ success: false, message: "Couldn't put your data together. Try again." });
  }
};

// DELETE /api/auth/me: deletes the account and everything linked to it.
// Confirmed with the password, or for a Google-only account by typing the
// account's email. Safe to run again if it stops partway: the account itself
// goes last.
exports.deleteAccount = async (req, res) => {
  try {
    const me = req.user.id;
    const { password, email } = req.body || {};
    const user = await User.findById(me);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    if (user.password) {
      if (!password || !(await bcrypt.compare(String(password), user.password))) {
        return res.status(401).json({ success: false, message: "That password isn't right." });
      }
    } else if (String(email || "").trim().toLowerCase() !== user.email.toLowerCase()) {
      return res.status(400).json({ success: false, message: "Type your account's email to confirm." });
    }

    const [tripIds, postIds] = await Promise.all([Trip.find({ userId: me }).distinct("_id"), Post.find({ userId: me }).distinct("_id")]);

    // Their posts and trips, then their marks on everyone else's
    await Post.deleteMany({ userId: me });
    await Trip.deleteMany({ userId: me });
    await Post.updateMany({ $or: [{ likes: me }, { "comments.userId": me }] }, { $pull: { likes: me, comments: { userId: me } } });
    await Post.updateMany({ "comments.likes": me }, { $pull: { "comments.$[].likes": me } });
    await Post.updateMany({ trip: { $in: tripIds } }, { $set: { trip: null } });
    await User.updateMany(
      { $or: [{ followers: me }, { following: me }, { blocked: me }, { followRequests: me }, { savedPosts: { $in: postIds } }] },
      { $pull: { followers: me, following: me, blocked: me, followRequests: me, savedPosts: { $in: postIds } } },
    );
    // The reports they made go; reports about them stay for the admin
    await Report.deleteMany({ reporter: me });
    // Out of every group, as if they'd left (a leader hands over), then off
    // every list they were waiting on, and out of the bell
    await LiveLocation.deleteMany({ user: me });
    await Story.deleteMany({ user: me });
    await Story.updateMany({ "views.user": me }, { $pull: { views: { user: me } } });
    // Their direct chats go for both, then they leave every group
    await removeChats(await Group.find({ kind: "direct", "members.user": me }).distinct("_id"));
    const groupIds = await Group.find({ "members.user": me }).distinct("_id");
    for (const id of groupIds) {
      await changeGroup(id, (group) => {
        const { newLeader } = removeMember(group, me);
        if (!group.members.length) return deleteGroup(group, me);
        return { after: (g) => newLeader && notify(newLeader.user, "new_leader", { group: g }) };
      }).catch((err) => console.error("Delete account, group:", err.message));
    }
    await Group.updateMany(
      { $or: [{ "requests.user": me }, { "invites.user": me }, { "invites.invitedBy": me }] },
      { $pull: { requests: { user: me }, invites: { $or: [{ user: me }, { invitedBy: me }] } } },
    );
    // Their trips leave the groups they were in, with what was waiting on them
    await Group.updateMany(
      { $or: [{ "linkRequests.trip": { $in: tripIds } }, { "linkRequests.by": me }] },
      { $pull: { linkRequests: { $or: [{ trip: { $in: tripIds } }, { by: me }] } } },
    );
    await TripChange.deleteMany({ trip: { $in: tripIds } });
    await GroupMessage.deleteMany({ user: me });
    await TripNote.deleteMany({ $or: [{ user: me }, { trip: { $in: tripIds } }] });
    // Shared packing and album photos: theirs, and everything on their trips
    await PackItem.deleteMany({ $or: [{ trip: { $in: tripIds } }, { addedBy: me }] });
    await PackItem.updateMany({ claimedBy: me }, { $set: { claimedBy: null } });
    await TripPhoto.deleteMany({ $or: [{ trip: { $in: tripIds } }, { user: me }] });
    await Trip.updateMany({ shownBy: me }, { $pull: { shownBy: me } });
    await TripSuggestion.deleteMany({ $or: [{ trip: { $in: tripIds } }, { by: me }] });
    await forgetPerson(me);
    await User.deleteOne({ _id: me });

    return res.status(200).json({ success: true, message: "Your account has been deleted." });
  } catch (error) {
    console.error("Delete account error:", error);
    return res.status(500).json({ success: false, message: "Couldn't delete the account. Try again." });
  }
};
