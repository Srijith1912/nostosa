const User = require("../models/User");

// Blocking, bans and the admin (report and block).
//
// The admin is named by the ADMIN_USERNAMES setting (usernames, comma
// separated), so who it is never lives in the code. Without it nobody is.
const adminNames = () =>
  (process.env.ADMIN_USERNAMES || "")
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);

async function isAdmin(userId) {
  const names = adminNames();
  if (!names.length || !userId) return false;
  const u = await User.findById(userId).select("username").lean();
  return Boolean(u?.username && names.includes(u.username.toLowerCase()));
}

const str = (x) => String(x?._id || x);

// The people whose things this person doesn't see: whoever they blocked,
// whoever blocked them, and banned accounts. A list of id strings.
async function hiddenPeople(me) {
  const [mine, others] = await Promise.all([
    User.findById(me).select("blocked").lean(),
    User.find({ $or: [{ blocked: me }, { bannedAt: { $ne: null } }] }).select("_id").lean(),
  ]);
  return [...new Set([...(mine?.blocked || []).map(str), ...others.map(str)])];
}

// Whether a and b have blocked each other, either way round
async function eitherBlocked(a, b) {
  if (!a || !b) return false;
  return Boolean(
    await User.exists({
      $or: [
        { _id: a, blocked: b },
        { _id: b, blocked: a },
      ],
    }),
  );
}

// Private accounts this person doesn't follow: their posts, trips and
// passport are closed to them (the profile still shows its name and picture,
// with Ask to follow). A list of id strings.
async function closedAccounts(me) {
  const docs = await User.find({ isPrivate: true, _id: { $ne: me }, followers: { $ne: me } }).select("_id").lean();
  return docs.map(str);
}

// Whose posts this person can't see: the hidden people plus closed accounts.
// Pass hiddenPeople's answer if it's already known.
async function postHidden(me, hidden) {
  const [h, closed] = await Promise.all([hidden ? Promise.resolve(hidden) : hiddenPeople(me), closedAccounts(me)]);
  return [...new Set([...h, ...closed])];
}

// Whether a profile is closed to this person (private, not followed, not theirs)
const isClosedTo = (user, me) =>
  Boolean(user?.isPrivate) && str(user) !== String(me) && !(user.followers || []).some((f) => str(f) === String(me));

// The posts a person may see: not removed, not by someone hidden from them,
// and not hidden by reports unless they wrote it. Merge it into a query.
function visiblePosts(me, hidden, extra = {}) {
  const query = { ...extra, removedAt: null, $or: [{ hiddenAt: null }, { userId: me }] };
  // Disappearing posts whose time is up (the TTL sweep runs about once a minute)
  query.$and = [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }];
  if (hidden.length) {
    query.$and.push({ userId: { $nin: hidden } }, ...(extra.userId ? [{ userId: extra.userId }] : []));
    delete query.userId;
  }
  return query;
}

module.exports = { adminNames, isAdmin, hiddenPeople, eitherBlocked, visiblePosts, closedAccounts, postHidden, isClosedTo };
