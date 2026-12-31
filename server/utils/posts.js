// Shared by the post and user controllers, so every post leaves the API in the
// same shape.

const MAX_IMAGES = 10;

// The colours a post's box can have; "" is the plain one. Same names as
// LABEL_COLORS in client/src/components/ui/labels.js.
const POST_COLORS = ["sky", "teal", "violet", "coral", "amber", "lime", "blossom"];
const cleanColor = (color) => (POST_COLORS.includes(color) ? color : "");

// How long a disappearing post lasts, in minutes: 5 minutes to 30 days.
const MAX_LASTS = 30 * 24 * 60;
// The moment it goes: null for "never" (null, 0 or ""), undefined when the
// value can't be used
const expiryFrom = (lasts) => {
  if (lasts === null || lasts === 0 || lasts === "") return null;
  const n = Number(lasts);
  if (!Number.isInteger(n) || n < 5 || n > MAX_LASTS) return undefined;
  return new Date(Date.now() + n * 60 * 1000);
};
// A post whose time is up, before Mongo's TTL sweep has deleted it
const isExpired = (post) => Boolean(post?.expiresAt && new Date(post.expiresAt) <= new Date());

// No email here: posts are visible to every signed-in user.
const POST_POPULATE = [
  { path: "userId", select: "name username profilePicture" },
  { path: "comments.userId", select: "name username profilePicture" },
  { path: "trip", select: "title destination duration startDate shareId" },
];

// A post as the client sees it:
// - `images` is always filled in, including for older posts with one `imageUrl`
// - `trip` is only there while the trip's public link is on. Turning sharing
//   off (or deleting the trip) removes it from the post.
// - comments by `hidden` people (blocked either way, or banned) are left out
const toPublicPost = (post, hidden = []) => {
  const p = typeof post.toObject === "function" ? post.toObject() : { ...post };
  const images = p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : [];
  const trip = p.trip?.shareId ? p.trip : null;
  const skip = new Set(hidden.map(String));
  const comments = skip.size ? (p.comments || []).filter((c) => !skip.has(String(c.userId?._id || c.userId))) : p.comments;
  return { ...p, images, imageUrl: images[0] || "", trip, comments };
};

// Web links only, no blanks or repeats, at most MAX_IMAGES
const cleanImages = (list) =>
  [
    ...new Set(
      (Array.isArray(list) ? list : [])
        .filter((u) => typeof u === "string")
        .map((u) => u.trim())
        .filter((u) => /^https?:\/\//i.test(u) && u.length <= 2000),
    ),
  ].slice(0, MAX_IMAGES);

module.exports = { POST_POPULATE, toPublicPost, cleanImages, cleanColor, expiryFrom, isExpired, MAX_LASTS };
