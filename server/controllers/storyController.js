const mongoose = require("mongoose");
const Story = require("../models/Story");
const User = require("../models/User");
const { hiddenPeople } = require("../utils/safety");
const { sameId } = require("../utils/groups");
const { openChat } = require("./dmController");
const { deliver } = require("./chatController");

// Stories (roadmap 6): a photo and a few words for 24 hours. Followers only:
// you see the stories of people you follow (and your own). The author alone
// sees who viewed one. A reply goes to your direct chat with the author.

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_A_DAY = 30;
const PERSON = "name username profilePicture";
const person = (u) => (u && u._id ? { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "" } : null);
const live = () => ({ expiresAt: { $gt: new Date() } });
const validId = (id) => mongoose.isValidObjectId(id);
const cleanPhoto = (v) => (typeof v === "string" && /^https:\/\/[^\s]{1,500}$/.test(v.trim()) ? v.trim() : "");

// A story the person may open: their own, or by someone they follow (and not
// blocked either way)
async function storyFor(req, res) {
  const story = validId(req.params.id) ? await Story.findOne({ _id: req.params.id, ...live() }) : null;
  const me = req.user.id;
  if (story && !sameId(story.user, me)) {
    const [mine, hidden] = await Promise.all([User.findById(me).select("following").lean(), hiddenPeople(me)]);
    const follows = (mine?.following || []).some((id) => sameId(id, story.user));
    if (!follows || hidden.includes(String(story.user))) {
      res.status(404).json({ success: false, message: "That story isn't there any more." });
      return null;
    }
  }
  if (!story) res.status(404).json({ success: false, message: "That story isn't there any more." });
  return story;
}

const shapeStory = (s, me) => ({
  id: s._id,
  photo: s.photo,
  caption: s.caption,
  at: s.createdAt,
  expiresAt: s.expiresAt,
  seen: (s.views || []).some((v) => sameId(v.user, me)),
  ...(sameId(s.user?._id || s.user, me) ? { viewCount: (s.views || []).length } : {}),
});

// POST /api/stories { photo, caption? }
exports.addStory = async (req, res) => {
  try {
    const photo = cleanPhoto(req.body?.photo);
    if (!photo) return res.status(400).json({ success: false, message: "A story needs a photo." });
    const caption = typeof req.body?.caption === "string" ? req.body.caption.trim().slice(0, 200) : "";
    const today = await Story.countDocuments({ user: req.user.id, ...live() });
    if (today >= MAX_A_DAY) return res.status(429).json({ success: false, message: `${MAX_A_DAY} stories at a time is the most.` });
    const story = await Story.create({ user: req.user.id, photo, caption, expiresAt: new Date(Date.now() + DAY_MS) });
    res.status(201).json({ success: true, story: shapeStory(story, req.user.id) });
  } catch (err) {
    console.error("Add story error:", err);
    res.status(500).json({ success: false, message: "Couldn't share the story. Try again." });
  }
};

// GET /api/stories: the Feed's row. [{ user, stories (oldest first), allSeen }]
// yours first, then people with stories you haven't seen, newest first
exports.storyRow = async (req, res) => {
  try {
    const me = req.user.id;
    const [mine, hidden] = await Promise.all([User.findById(me).select("following").lean(), hiddenPeople(me)]);
    const skip = new Set(hidden);
    const authors = [me, ...(mine?.following || []).map(String).filter((id) => !skip.has(id))];
    const found = await Story.find({ user: { $in: authors }, ...live() })
      .sort({ createdAt: 1 })
      .populate({ path: "user", select: PERSON })
      .lean();
    const by = new Map();
    for (const s of found) {
      if (!s.user) continue;
      const key = String(s.user._id);
      if (!by.has(key)) by.set(key, { user: person(s.user), mine: key === String(me), stories: [] });
      by.get(key).stories.push(shapeStory(s, me));
    }
    const row = [...by.values()].map((r) => ({ ...r, allSeen: r.mine || r.stories.every((s) => s.seen), latest: r.stories[r.stories.length - 1].at }));
    row.sort((a, b) => Number(b.mine) - Number(a.mine) || Number(a.allSeen) - Number(b.allSeen) || new Date(b.latest) - new Date(a.latest));
    res.status(200).json({ success: true, row });
  } catch (err) {
    console.error("Story row error:", err);
    res.status(500).json({ success: false, message: "Couldn't load stories." });
  }
};

// POST /api/stories/:id/view: you've seen it (not counted for the author)
exports.viewStory = async (req, res) => {
  try {
    const story = await storyFor(req, res);
    if (!story) return;
    if (!sameId(story.user, req.user.id)) {
      await Story.updateOne({ _id: story._id, "views.user": { $ne: req.user.id } }, { $push: { views: { user: req.user.id, at: new Date() } } });
    }
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("View story error:", err);
    res.status(500).json({ success: false, message: "Couldn't load the story." });
  }
};

// GET /api/stories/:id/viewers: the author only, newest first
exports.viewers = async (req, res) => {
  try {
    const story = await storyFor(req, res);
    if (!story) return;
    if (!sameId(story.user, req.user.id)) return res.status(403).json({ success: false, message: "Only the author sees who viewed it." });
    await story.populate({ path: "views.user", select: PERSON });
    const hidden = new Set(await hiddenPeople(req.user.id));
    const viewers = story.views
      .filter((v) => v.user && v.user._id && !hidden.has(String(v.user._id)))
      .sort((a, b) => b.at - a.at)
      .map((v) => ({ user: person(v.user), at: v.at }));
    res.status(200).json({ success: true, viewers });
  } catch (err) {
    console.error("Story viewers error:", err);
    res.status(500).json({ success: false, message: "Couldn't load who viewed it." });
  }
};

// DELETE /api/stories/:id: the author takes it down
exports.deleteStory = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ success: false, message: "Story not found" });
    const gone = await Story.deleteOne({ _id: req.params.id, user: req.user.id });
    if (!gone.deletedCount) return res.status(404).json({ success: false, message: "Story not found" });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Delete story error:", err);
    res.status(500).json({ success: false, message: "Couldn't delete it. Try again." });
  }
};

// POST /api/stories/:id/reply { text }: goes to your direct chat with the
// author (a request, when they don't follow you), with the story's photo
exports.replyToStory = async (req, res) => {
  try {
    const story = await storyFor(req, res);
    if (!story) return;
    if (sameId(story.user, req.user.id)) return res.status(400).json({ success: false, message: "That's your own story." });
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 2000) : "";
    if (!text) return res.status(400).json({ success: false, message: "Write something first." });
    const { chat, status, message } = await openChat(req.user.id, String(story.user));
    if (!chat) return res.status(status).json({ success: false, message });
    await deliver(chat, req.user.id, { text, story: { photo: story.photo, caption: story.caption, at: story.createdAt } });
    res.status(201).json({ success: true, chat: chat._id });
  } catch (err) {
    console.error("Story reply error:", err);
    res.status(500).json({ success: false, message: "Couldn't send that. Try again." });
  }
};
