const mongoose = require("mongoose");
const User = require("../models/User");
const Post = require("../models/Post");
const Trip = require("../models/Trip");
const Group = require("../models/Group");

const PUBLIC_FIELDS = "name username profilePicture bio homeCountry travelInterests createdAt";
const { normalise, usernameProblem } = require("../utils/usernames");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const { POST_POPULATE, toPublicPost } = require("../utils/posts");
const { tripPhase } = require("../utils/trips");
const { hiddenPeople, visiblePosts, eitherBlocked, isClosedTo } = require("../utils/safety");
const { notify } = require("../utils/groups");
const Notification = require("../models/Notification");

// @desc    Public profile for any user (+ follow counts and relationship to viewer)
// @route   GET /api/users/:id
// @access  Protected
const getUserProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "User not found" });
    }
    const user = await User.findById(req.params.id).select(
      PUBLIC_FIELDS + " followers following blocked bannedAt isPrivate followRequests",
    );
    const viewerId = req.user.id;
    // Someone who blocked you, or a banned account, isn't there for you
    if (!user || user.bannedAt || user.blocked.some((id) => id.toString() === viewerId)) {
      return res.status(404).json({ message: "User not found" });
    }
    const viewer = await User.findById(viewerId).select("blocked").lean();
    const blocked = (viewer?.blocked || []).some((id) => id.toString() === user._id.toString());

    const isFollowing = user.followers.some((id) => id.toString() === viewerId);
    // A private profile you don't follow: name, picture and counts only
    const locked = isClosedTo(user, viewerId);

    res.status(200).json({
      profile: {
        id: user._id,
        name: user.name,
        username: user.username || "",
        profilePicture: user.profilePicture || "",
        bio: user.bio || "",
        homeCountry: user.homeCountry || "",
        travelInterests: locked ? [] : user.travelInterests || [],
        createdAt: user.createdAt,
        isPrivate: Boolean(user.isPrivate),
        locked,
        requested: (user.followRequests || []).some((id) => id.toString() === viewerId),
        followerCount: user.followers.length,
        followingCount: user.following.length,
        isFollowing,
        blocked,
        isSelf: user._id.toString() === viewerId,
      },
    });
  } catch (error) {
    console.error("Get user profile error:", error);
    res.status(500).json({ message: "Server error fetching profile" });
  }
};

// @desc    The trips on a profile, newest first, without itineraries or notes.
//          You get all of yours. Others get the ones you chose to show, and
//          never one that's still ahead or under way: that would tell people
//          when you're away from home.
// @route   GET /api/users/:id/trips
// @access  Protected
const getUserTrips = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "User not found" });
    }
    const who = req.params.id;
    const own = who === req.user.id;
    if (!own) {
      const owner = await User.findById(who).select("isPrivate followers").lean();
      if (isClosedTo(owner, req.user.id)) return res.status(200).json({ trips: [], locked: true });
    }
    const [made, shown] = await Promise.all([
      Trip.find({ userId: who, ...(own ? {} : { showOnProfile: true }) })
        .select("title destination duration startDate shareId showOnProfile createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      // Group trips someone else made that this person shows: only while the
      // link is on and they're still in the trip's group
      Trip.find({ shownBy: who, userId: { $ne: who }, shareId: { $exists: true }, group: { $ne: null } })
        .select("title destination duration startDate shareId group createdAt")
        .lean(),
    ]);
    const groups = shown.length
      ? await Group.find({ _id: { $in: shown.map((t) => t.group) }, "members.user": who }).distinct("_id")
      : [];
    const stillIn = new Set(groups.map(String));
    const theirs = shown
      .filter((t) => stillIn.has(String(t.group)))
      .map(({ group, ...t }) => ({ ...t, showOnProfile: true, fromGroup: true }));

    const trips = [...made, ...theirs]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((t) => ({ ...t, phase: tripPhase(t) }));
    res.status(200).json({ trips: own ? trips : trips.filter((t) => t.phase !== "ahead") });
  } catch (error) {
    console.error("Get user trips error:", error);
    res.status(500).json({ message: "Server error fetching trips" });
  }
};

// @desc    Toggle follow/unfollow on another user
// @route   POST /api/users/:id/follow
// @access  Protected
const toggleFollow = async (req, res) => {
  try {
    const targetId = req.params.id;
    const viewerId = req.user.id;

    if (targetId === viewerId) {
      return res.status(400).json({ message: "You can't follow yourself" });
    }

    const target = await User.findById(targetId);
    if (!target) {
      return res.status(404).json({ message: "User not found" });
    }
    if (await eitherBlocked(viewerId, targetId)) {
      return res.status(403).json({ message: "You can't follow this account." });
    }

    const alreadyFollowing = target.followers.some(
      (id) => id.toString() === viewerId,
    );

    // A private account: asking to follow (again to take the ask back)
    if (!alreadyFollowing && target.isPrivate) {
      const asked = target.followRequests.some((id) => id.toString() === viewerId);
      if (asked) {
        await User.findByIdAndUpdate(targetId, { $pull: { followRequests: viewerId } });
        await Notification.deleteMany({ user: targetId, actor: viewerId, type: "follow_request" });
      } else {
        await User.findByIdAndUpdate(targetId, { $addToSet: { followRequests: viewerId } });
        await notify(targetId, "follow_request", { actor: viewerId });
      }
      return res.status(200).json({ following: false, requested: !asked, followerCount: target.followers.length });
    }

    if (alreadyFollowing) {
      await User.findByIdAndUpdate(targetId, { $pull: { followers: viewerId } });
      await User.findByIdAndUpdate(viewerId, { $pull: { following: targetId } });
    } else {
      await User.findByIdAndUpdate(targetId, {
        $addToSet: { followers: viewerId },
      });
      await User.findByIdAndUpdate(viewerId, {
        $addToSet: { following: targetId },
      });
    }

    const updated = await User.findById(targetId).select("followers");
    res.status(200).json({
      following: !alreadyFollowing,
      requested: false,
      followerCount: updated.followers.length,
    });
  } catch (error) {
    console.error("Toggle follow error:", error);
    res.status(500).json({ message: "Server error toggling follow" });
  }
};

// @desc    Take someone off your followers (they aren't told; they can
//          follow again, or ask again on a private account)
// @route   DELETE /api/users/me/followers/:id
// @access  Protected
const removeFollower = async (req, res) => {
  try {
    const them = req.params.id;
    if (!mongoose.isValidObjectId(them)) return res.status(404).json({ message: "User not found" });
    await User.findByIdAndUpdate(req.user.id, { $pull: { followers: them } });
    await User.findByIdAndUpdate(them, { $pull: { following: req.user.id } });
    const me = await User.findById(req.user.id).select("followers");
    res.status(200).json({ removed: true, followerCount: me ? me.followers.length : 0 });
  } catch (error) {
    console.error("Remove follower error:", error);
    res.status(500).json({ message: "Couldn't remove them. Try again." });
  }
};

// @desc    List a user's followers
// @route   GET /api/users/:id/followers
// @access  Protected
const getFollowers = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate(
      "followers",
      PUBLIC_FIELDS,
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (isClosedTo(user, req.user.id)) return res.status(403).json({ message: "This profile is private." });
    res.status(200).json({ users: user.followers });
  } catch (error) {
    console.error("Get followers error:", error);
    res.status(500).json({ message: "Server error fetching followers" });
  }
};

// @desc    List who a user follows
// @route   GET /api/users/:id/following
// @access  Protected
const getFollowing = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate(
      "following",
      PUBLIC_FIELDS,
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (isClosedTo(user, req.user.id)) return res.status(403).json({ message: "This profile is private." });
    res.status(200).json({ users: user.following });
  } catch (error) {
    console.error("Get following error:", error);
    res.status(500).json({ message: "Server error fetching following" });
  }
};

// @desc    Feed of posts from people the current user follows
// @route   GET /api/users/me/feed
// @access  Protected
const getFollowingFeed = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).select("following");
    const authorIds = me.following || [];
    const hidden = await hiddenPeople(req.user.id);

    const posts = await Post.find(visiblePosts(req.user.id, hidden, {
      userId: { $in: authorIds },
      isArchived: { $ne: true },
    }))
      .populate(POST_POPULATE)
      .sort({ createdAt: -1 });

    res.status(200).json({ posts: posts.map((p) => toPublicPost(p, hidden)) });
  } catch (error) {
    console.error("Get following feed error:", error);
    res.status(500).json({ message: "Server error fetching following feed" });
  }
};

const SUGGESTION_LIMIT = 3;

// Travellers like you (roadmap 6): people to follow, each with a reason. They
// score for places you both went to (from their past trips with the public
// link on: never a trip ahead or under way, so nobody learns who is going
// where, or when), for shared travel interests, and for planning at the same
// pace. Private accounts aren't suggested (their interests and trips are
// theirs to show). People who posted recently fill in.
const placeKey = (d) => String(d || "").split(",")[0].trim().toLowerCase();
const andList = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0] || "");
const usualPace = (paces) => Object.entries(paces).sort((x, y) => y[1] - x[1])[0]?.[0] || null;

// @route   GET /api/users/me/suggested   → { users: [{ id, name, profilePicture, reason, sharedInterests }] }
// @access  Protected
const getSuggestedUsers = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).select("following travelInterests");
    if (!me) return res.status(404).json({ message: "User not found" });

    const skip = [me._id, ...me.following, ...(await hiddenPeople(req.user.id)).map((h) => new mongoose.Types.ObjectId(h))];
    const mine = new Set(me.travelInterests);
    const myTrips = await Trip.find({ userId: me._id }).select("destination travelStyle").lean();
    const myPlaces = new Map(myTrips.map((t) => [placeKey(t.destination), String(t.destination).split(",")[0].trim()]).filter(([k]) => k));
    const myPaces = {};
    myTrips.forEach((t) => t.travelStyle && (myPaces[t.travelStyle] = (myPaces[t.travelStyle] || 0) + 1));
    const myPace = usualPace(myPaces);

    // Others' public, past trips: places in common, and their usual pace
    const theirTrips = myTrips.length
      ? await Trip.find({ userId: { $nin: skip }, shareId: { $ne: null } })
          .select("userId destination travelStyle startDate duration")
          .sort({ updatedAt: -1 })
          .limit(1000)
          .lean()
      : [];
    const byPerson = new Map(); // id → { places: Map, paces: {} }
    for (const t of theirTrips) {
      if (tripPhase(t) !== "past") continue;
      const id = String(t.userId);
      if (!byPerson.has(id)) byPerson.set(id, { places: new Map(), paces: {} });
      const p = byPerson.get(id);
      const k = placeKey(t.destination);
      if (myPlaces.has(k)) p.places.set(k, myPlaces.get(k));
      if (t.travelStyle) p.paces[t.travelStyle] = (p.paces[t.travelStyle] || 0) + 1;
    }
    const tripIds = [...byPerson.entries()].filter(([, p]) => p.places.size || (myPace && usualPace(p.paces) === myPace)).map(([id]) => id);

    const fields = "name profilePicture travelInterests";
    const ors = [...(mine.size ? [{ travelInterests: { $in: [...mine] } }] : []), ...(tripIds.length ? [{ _id: { $in: tripIds } }] : [])];
    const candidates = ors.length
      ? await User.find({ _id: { $nin: skip }, isPrivate: { $ne: true }, bannedAt: null, $or: ors }).select(fields).limit(200).lean()
      : [];

    const scored = candidates
      .map((u) => {
        const trips = byPerson.get(String(u._id));
        const sharedInterests = (u.travelInterests || []).filter((i) => mine.has(i));
        const places = trips ? [...trips.places.values()] : [];
        const samePace = Boolean(myPace && trips && usualPace(trips.paces) === myPace);
        const score = places.length * 3 + sharedInterests.length * 2 + (samePace ? 1 : 0);
        let reason = "";
        if (places.length) reason = `Also went to ${andList(places.slice(0, 2))}`;
        else if (sharedInterests.length) reason = `Also into ${andList(sharedInterests.slice(0, 2).map((i) => i.toLowerCase()))}`;
        else if (samePace) reason = `Plans ${myPace} trips too`;
        return { ...u, sharedInterests, reason, score };
      })
      .filter((u) => u.score > 0)
      .sort((x, y) => y.score - x.score)
      .slice(0, SUGGESTION_LIMIT);

    if (scored.length < SUGGESTION_LIMIT) {
      const recent = await Post.aggregate([
        { $match: { isArchived: { $ne: true }, removedAt: null, userId: { $nin: [...skip, ...scored.map((u) => u._id)] } } },
        { $group: { _id: "$userId", last: { $max: "$createdAt" } } },
        { $sort: { last: -1 } },
        { $limit: 10 },
      ]);
      const ids = recent.map((r) => r._id.toString());
      const authors = await User.find({ _id: { $in: ids }, isPrivate: { $ne: true }, bannedAt: null }).select(fields).lean();
      authors.sort((x, y) => ids.indexOf(x._id.toString()) - ids.indexOf(y._id.toString()));
      scored.push(...authors.slice(0, SUGGESTION_LIMIT - scored.length).map((u) => ({ ...u, sharedInterests: [], reason: "Posted recently" })));
    }

    res.status(200).json({
      users: scored.map((u) => ({
        id: u._id,
        name: u.name,
        profilePicture: u.profilePicture || "",
        reason: u.reason,
        sharedInterests: u.sharedInterests,
      })),
    });
  } catch (error) {
    console.error("Get suggested users error:", error);
    res.status(500).json({ message: "Server error fetching suggestions" });
  }
};

// @desc    People to invite: usernames that start with q ("@pri"), or names
//          with a word that does. You aren't in the list.
// @route   GET /api/users/search?q=
// @access  Protected
const searchUsers = async (req, res) => {
  try {
    const q = normalise(req.query.q).slice(0, 30);
    if (q.length < 2) return res.status(200).json({ users: [] });
    const start = new RegExp("^" + escapeRegex(q), "i");
    const word = new RegExp("(^|\\s)" + escapeRegex(q), "i");
    const hidden = await hiddenPeople(req.user.id);
    const found = await User.find({ _id: { $nin: [req.user.id, ...hidden] }, $or: [{ username: start }, { name: word }] })
      .select("name username profilePicture")
      .limit(20)
      .lean();
    // Username matches first, then shorter usernames
    const rank = (u) => (start.test(u.username || "") ? 0 : 1);
    found.sort((a, b) => rank(a) - rank(b) || (a.username || "").length - (b.username || "").length);
    res.status(200).json({
      users: found.slice(0, 8).map((u) => ({ id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" })),
    });
  } catch (error) {
    console.error("Search users error:", error);
    res.status(500).json({ message: "Couldn't search people. Try again." });
  }
};

// @desc    Whether a username can be used: { available, message }
// @route   GET /api/users/username-check?u=
// @access  Protected
const checkUsername = async (req, res) => {
  try {
    const wanted = normalise(req.query.u);
    const current = (await User.findById(req.user.id).select("username").lean())?.username || "";
    const problem = usernameProblem(wanted, current);
    if (problem) return res.status(200).json({ available: false, message: problem });
    const taken = await User.exists({ username: wanted, _id: { $ne: req.user.id } });
    res.status(200).json(taken ? { available: false, message: "That username is taken." } : { available: true, message: "Available" });
  } catch (error) {
    console.error("Check username error:", error);
    res.status(500).json({ message: "Couldn't check that username. Try again." });
  }
};

// @desc    Block someone: you stop following each other, and neither of you
//          sees the other's posts, comments or chat messages. They aren't told.
// @route   POST /api/users/:id/block
// @access  Protected
const blockUser = async (req, res) => {
  try {
    const me = req.user.id;
    const them = req.params.id;
    if (!mongoose.isValidObjectId(them) || !(await User.exists({ _id: them }))) {
      return res.status(404).json({ message: "User not found" });
    }
    if (them === me) return res.status(400).json({ message: "You can't block yourself." });
    await Promise.all([
      User.updateOne({ _id: me }, { $addToSet: { blocked: them }, $pull: { following: them, followers: them, followRequests: them } }),
      User.updateOne({ _id: them }, { $pull: { following: me, followers: me, followRequests: me } }),
    ]);
    res.status(200).json({ blocked: true });
  } catch (error) {
    console.error("Block error:", error);
    res.status(500).json({ message: "Couldn't block them. Try again." });
  }
};

// @desc    Unblock someone (follows don't come back)
// @route   DELETE /api/users/:id/block
// @access  Protected
const unblockUser = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "User not found" });
    await User.updateOne({ _id: req.user.id }, { $pull: { blocked: req.params.id } });
    res.status(200).json({ blocked: false });
  } catch (error) {
    console.error("Unblock error:", error);
    res.status(500).json({ message: "Couldn't unblock them. Try again." });
  }
};

// @desc    The people you blocked, newest first
// @route   GET /api/users/me/blocked
// @access  Protected
const getBlocked = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).select("blocked").lean();
    const ids = (me?.blocked || []).map(String);
    const users = await User.find({ _id: { $in: ids } }).select("name username profilePicture").lean();
    users.sort((a, b) => ids.lastIndexOf(String(b._id)) - ids.lastIndexOf(String(a._id)));
    res.status(200).json({
      users: users.map((u) => ({ id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" })),
    });
  } catch (error) {
    console.error("Get blocked error:", error);
    res.status(500).json({ message: "Couldn't load the people you blocked." });
  }
};

// Adds a follow both ways round (requester follows target)
const addFollow = (target, requester) =>
  Promise.all([
    User.findByIdAndUpdate(target, { $addToSet: { followers: requester }, $pull: { followRequests: requester } }),
    User.findByIdAndUpdate(requester, { $addToSet: { following: target } }),
  ]);

// @desc    Switch the private profile on or off. Turning it off lets in
//          everyone who was waiting.
// @route   PUT /api/users/me/privacy { isPrivate }
// @access  Protected
const setPrivacy = async (req, res) => {
  try {
    const isPrivate = req.body?.isPrivate === true;
    const me = await User.findById(req.user.id).select("isPrivate followRequests");
    if (!isPrivate && me.followRequests.length) {
      const waiting = me.followRequests.map(String);
      await Promise.all(waiting.map((r) => addFollow(req.user.id, r)));
      await notify(waiting, "follow_accepted", { actor: req.user.id });
      await Notification.deleteMany({ user: req.user.id, type: "follow_request" });
    }
    await User.findByIdAndUpdate(req.user.id, { isPrivate, ...(isPrivate ? {} : { followRequests: [] }) });
    res.status(200).json({ isPrivate });
  } catch (error) {
    console.error("Set privacy error:", error);
    res.status(500).json({ message: "Couldn't change that. Try again." });
  }
};

// @desc    The people asking to follow you, newest first
// @route   GET /api/users/me/requests
// @access  Protected
const getFollowRequests = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).populate("followRequests", PUBLIC_FIELDS + " bannedAt").lean();
    const hidden = new Set(await hiddenPeople(req.user.id));
    const users = (me.followRequests || [])
      .filter((u) => u && !u.bannedAt && !hidden.has(String(u._id)))
      .reverse()
      .map((u) => ({ id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" }));
    res.status(200).json({ users });
  } catch (error) {
    console.error("Get follow requests error:", error);
    res.status(500).json({ message: "Couldn't load the requests." });
  }
};

// @desc    Say yes or no to someone asking to follow you
// @route   POST /api/users/me/requests/:id { accept }
// @access  Protected
const answerFollowRequest = async (req, res) => {
  try {
    const who = req.params.id;
    if (!mongoose.isValidObjectId(who)) return res.status(404).json({ message: "Request not found" });
    const me = await User.findById(req.user.id).select("followRequests");
    if (!me.followRequests.some((id) => id.toString() === who)) {
      return res.status(404).json({ message: "That request isn't waiting any more." });
    }
    if (req.body?.accept === true && !(await eitherBlocked(req.user.id, who))) {
      await addFollow(req.user.id, who);
      await notify(who, "follow_accepted", { actor: req.user.id });
    } else {
      await User.findByIdAndUpdate(req.user.id, { $pull: { followRequests: who } });
    }
    await Notification.updateMany({ user: req.user.id, actor: who, type: "follow_request" }, { read: true });
    const updated = await User.findById(req.user.id).select("followRequests followers").lean();
    res.status(200).json({ waiting: updated.followRequests.length, followerCount: updated.followers.length });
  } catch (error) {
    console.error("Answer follow request error:", error);
    res.status(500).json({ message: "Couldn't answer that. Try again." });
  }
};

module.exports = {
  removeFollower,
  setPrivacy,
  getFollowRequests,
  answerFollowRequest,
  blockUser,
  unblockUser,
  getBlocked,
  searchUsers,
  checkUsername,
  getSuggestedUsers,
  getUserProfile,
  getUserTrips,
  toggleFollow,
  getFollowers,
  getFollowing,
  getFollowingFeed,
};
