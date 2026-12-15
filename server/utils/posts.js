// Shared by the post and user controllers, so every post leaves the API in the
// same shape.

const MAX_IMAGES = 10;

// No email here: posts are visible to every signed-in user.
const POST_POPULATE = [
  { path: "userId", select: "name profilePicture" },
  { path: "comments.userId", select: "name profilePicture" },
  { path: "trip", select: "title destination duration startDate shareId" },
];

// A post as the client sees it:
// - `images` is always filled in, including for older posts with one `imageUrl`
// - `trip` is only there while the trip's public link is on. Turning sharing
//   off (or deleting the trip) removes it from the post.
const toPublicPost = (post) => {
  const p = typeof post.toObject === "function" ? post.toObject() : { ...post };
  const images = p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : [];
  const trip = p.trip?.shareId ? p.trip : null;
  return { ...p, images, imageUrl: images[0] || "", trip };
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

module.exports = { POST_POPULATE, toPublicPost, cleanImages };
