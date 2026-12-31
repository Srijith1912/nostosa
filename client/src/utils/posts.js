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

// How a person shows on a post: their username, or their name for an account
// without one (and "A former member" once it's deleted)
export const handleOf = (author) => author?.username || author?.name || "A former member";

// The feed's short form: "now", "5m", "2h", "3d", then the date
export const shortPostTime = (dateStr) => {
  const date = new Date(dateStr);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d`;
  const thisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(thisYear ? {} : { year: "numeric" }) });
};

// Disappearing posts: how long one lasts is in minutes, 1 hour to 30 days
// here (the server takes 5 minutes to 30 days)
export const MAX_LASTS = 30 * 24 * 60;
export const MIN_LASTS = 5; // the server's shortest
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
// "2 days 6 hours", "3 hours 30 minutes", "30 days"
export const lastsLabel = (minutes) => {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = Math.round(minutes % 60);
  return [days && plural(days, "day"), hours && plural(hours, "hour"), mins && plural(mins, "minute")].filter(Boolean).join(" ") || "under a minute";
};
// The time left on a post that disappears: "Gone in 3 days", "Gone in 5h",
// "Gone in 20m"; null when it stays
export const goneIn = (expiresAt) => {
  if (!expiresAt) return null;
  const left = Math.max(0, new Date(expiresAt).getTime() - Date.now()) / 60000;
  if (left < 60) return `Gone in ${Math.max(1, Math.ceil(left))}m`;
  if (left < 48 * 60) return `Gone in ${Math.ceil(left / 60)}h`;
  return `Gone in ${plural(Math.ceil(left / 1440), "day")}`;
};

export const formatCount = (n) => {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.round(n / 1000)}k`;
};

export const MAX_PHOTOS = 10;
export const MAX_CAPTION = 500;

const loadsAsImage = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    const done = (ok) => {
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), 12000);
    img.referrerPolicy = "no-referrer"; // as the feed shows it
    img.onload = () => done(img.naturalWidth > 1);
    img.onerror = () => done(false);
    img.src = url;
  });

// Checks a pasted photo link by loading it: what a link looks like says little
// about whether there's a picture behind it. Resolves to { url } or { error }.
export async function checkImageLink(raw) {
  let text = raw.trim();
  if (/^data:/i.test(text)) {
    return { error: "That's a copy of the picture, not a link to it. Open the photo in its own tab and copy the address from there." };
  }
  if (!/^[a-z]+:/i.test(text)) text = `https://${text.replace(/^\/+/, "")}`;
  let link;
  try {
    link = new URL(text);
  } catch {
    return { error: "That doesn't look like a link." };
  }
  // A Google Images result carries the real picture's address inside it
  const inner = link.hostname.includes("google.") && link.searchParams.get("imgurl");
  // https only: the live site can't show http pictures
  const url = (inner || link.href).replace(/^http:/i, "https:");
  if (url.length > 2000) return { error: "That link is too long to save. Try another copy of the photo." };
  if (await loadsAsImage(url)) return { url };
  return {
    error: "No picture loads from that link. If it's a web page, right-click the photo on it, choose “Copy image address” and paste that.",
  };
}

// Like ids are strings or ObjectIds, depending on where the post came from
export const hasId = (ids, id) => (ids || []).some((x) => x && x.toString() === id);

export const toggleId = (ids, id) =>
  hasId(ids, id) ? ids.filter((x) => x && x.toString() !== id) : [...(ids || []), id];

// Width over height of a picture that has loaded, or null
export const photoShape = (img) => (img?.naturalWidth ? img.naturalWidth / img.naturalHeight : null);
