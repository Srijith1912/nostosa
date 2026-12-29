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
const { hiddenPeople, visiblePosts, eitherBlocked } = require("../utils/safety");

// @desc    Public profile for any user (+ follow counts and relationship to viewer)
// @route   GET /api/users/:id
// @access  Protected
const getUserProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "User not found" });
    }
    const user = await User.findById(req.params.id).select(
      PUBLIC_FIELDS + " followers following blocked bannedAt",
    );
    const viewerId = req.user.id;
    // Someone who blocked you, or a banned account, isn't there for you
    if (!user || user.bannedAt || user.blocked.some((id) => id.toString() === viewerId)) {
      return res.status(404).json({ message: "User not found" });
    }
    const viewer = await User.findById(viewerId).select("blocked").lean();
    const blocked = (viewer?.blocked || []).some((id) => id.toString() === user._id.toString());

    const isFollowing = user.followers.some((id) => id.toString() === viewerId);

    res.status(200).json({
      profile: {
        id: user._id,
        name: user.name,
        username: user.username || "",
        profilePicture: user.profilePicture || "",
        bio: user.bio || "",
        homeCountry: user.homeCountry || "",
        travelInterests: user.travelInterests || [],
        createdAt: user.createdAt,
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
      followerCount: updated.followers.length,
    });
  } catch (error) {
    console.error("Toggle follow error:", error);
    res.status(500).json({ message: "Server error toggling follow" });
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

// @desc    People to follow: not followed yet, most shared travel interests
//          first. If there aren't enough, people who posted recently fill in.
// @route   GET /api/users/me/suggested
// @access  Protected
const getSuggestedUsers = async (req, res) => {
  try {
    const me = await User.findById(req.user.id).select("following travelInterests");
    if (!me) return res.status(404).json({ message: "User not found" });

    const skip = [me._id, ...me.following, ...(await hiddenPeople(req.user.id)).map((h) => new mongoose.Types.ObjectId(h))];
    const mine = new Set(me.travelInterests);
    const fields = "name profilePicture travelInterests";

    const similar = mine.size
      ? await User.find({ _id: { $nin: skip }, travelInterests: { $in: [...mine] } })
          .select(fields)
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()
      : [];
    const users = similar
      .map((u) => ({ ...u, shared: u.travelInterests.filter((i) => mine.has(i)) }))
      .sort((a, b) => b.shared.length - a.shared.length)
      .slice(0, SUGGESTION_LIMIT);

    if (users.length < SUGGESTION_LIMIT) {
      const recent = await Post.aggregate([
        { $match: { isArchived: { $ne: true }, userId: { $nin: [...skip, ...users.map((u) => u._id)] } } },
        { $group: { _id: "$userId", last: { $max: "$createdAt" } } },
        { $sort: { last: -1 } },
        { $limit: 10 },
      ]);
      const ids = recent.map((r) => r._id.toString());
      const authors = await User.find({ _id: { $in: ids } }).select(fields).lean();
      authors.sort((a, b) => ids.indexOf(a._id.toString()) - ids.indexOf(b._id.toString()));
      users.push(...authors.slice(0, SUGGESTION_LIMIT - users.length).map((u) => ({ ...u, shared: [] })));
    }

    res.status(200).json({
      users: users.map((u) => ({
        id: u._id,
        name: u.name,
        profilePicture: u.profilePicture || "",
        sharedInterests: u.shared,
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
      User.updateOne({ _id: me }, { $addToSet: { blocked: them }, $pull: { following: them, followers: them } }),
      User.updateOne({ _id: them }, { $pull: { following: me, followers: me } }),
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

module.exports = {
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
