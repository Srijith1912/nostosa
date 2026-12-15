// Small helpers for posts, shared by the feed, the post popup and the profile.

// Every photo on a post. Posts from before several photos were possible only
// have imageUrl.
export const postPhotos = (post) =>
  post.images?.length ? post.images : post.imageUrl ? [post.imageUrl] : [];

export const formatPostTime = (dateStr) => {
  const date = new Date(dateStr);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export const formatCount = (n) => {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.round(n / 1000)}k`;
};

export const MAX_PHOTOS = 10;
export const MAX_CAPTION = 500;

// A link to an image file, or to a host that serves images without an extension
export const isProbablyImageUrl = (url) =>
  /^https?:\/\//i.test(url) &&
  (/\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i.test(url) ||
    /(unsplash|imgur|i\.ibb\.co|ibb\.co|postimg|flickr|staticflickr|cloudinary|googleusercontent|pexels|pixabay|images\.|cdn\.|media\.)/i.test(url));

// Like ids are strings or ObjectIds, depending on where the post came from
export const hasId = (ids, id) => (ids || []).some((x) => x && x.toString() === id);

export const toggleId = (ids, id) =>
  hasId(ids, id) ? ids.filter((x) => x && x.toString() !== id) : [...(ids || []), id];
