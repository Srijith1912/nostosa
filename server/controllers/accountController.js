// A person's own account: a copy of their data, and deleting the account.

const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Trip = require("../models/Trip");
const Post = require("../models/Post");

// Drops Mongo's bookkeeping (__v) and turns ids into plain strings
const clean = (value) => JSON.parse(JSON.stringify(value, (key, v) => (key === "__v" ? undefined : v)));

// GET /api/auth/me/export: everything Nostosa keeps about you, as a JSON file
exports.exportMyData = async (req, res) => {
  try {
    const me = req.user.id;
    const user = await User.findById(me).populate("followers following", "name").lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const [trips, posts, commentedOn, liked] = await Promise.all([
      Trip.find({ userId: me }).sort({ createdAt: 1 }).lean(),
      Post.find({ userId: me }).sort({ createdAt: 1 }).lean(),
      Post.find({ userId: { $ne: me }, "comments.userId": me }, { comments: 1 }).lean(),
      Post.find({ likes: me }, { _id: 1 }).lean(),
    ]);

    const data = {
      exportedAt: new Date().toISOString(),
      about:
        "Everything Nostosa keeps about your account. Packing ticks, theme and other display choices are kept in your browser, not by Nostosa, so they aren't in here.",
      account: {
        id: user._id,
        name: user.name,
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
      { $or: [{ followers: me }, { following: me }, { savedPosts: { $in: postIds } }] },
      { $pull: { followers: me, following: me, savedPosts: { $in: postIds } } },
    );
    await User.deleteOne({ _id: me });

    return res.status(200).json({ success: true, message: "Your account has been deleted." });
  } catch (error) {
    console.error("Delete account error:", error);
    return res.status(500).json({ success: false, message: "Couldn't delete the account. Try again." });
  }
};
