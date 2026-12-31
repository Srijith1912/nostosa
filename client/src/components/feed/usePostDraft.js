import { useState } from "react";
import { uploadToCloudinary } from "../../utils/cloudinary";
import { MAX_PHOTOS, checkImageLink, postPhotos } from "../../utils/posts";

// lasts: minutes until a disappearing post goes, null for one that stays, and
// (editing) undefined to keep the time it already has, expiresAt
const BLANK = { caption: "", place: "", trip: null, photos: [], color: "", lasts: null, expiresAt: null };

let nextId = 0;
const photoItem = (fields) => ({ id: ++nextId, url: "", progress: 0, error: "", ...fields });

const fromPost = (post) => ({
  caption: post.caption || "",
  place: post.destinationTag || "",
  trip: post.trip || null,
  color: post.color || "",
  lasts: undefined,
  expiresAt: post.expiresAt || null,
  photos: postPhotos(post).map((url) => photoItem({ url })),
});

// What's being written in the post form: a new post, or the one being edited.
// A photo is { id, url, progress, error }; url is empty while it uploads (or,
// for a pasted link, while it's being checked).
// start: what a new post begins with, e.g. { trip, place } from My trips
export default function usePostDraft(post, start) {
  const [draft, setDraft] = useState(() => (post ? fromPost(post) : { ...BLANK, ...start }));
  const [cleared, setCleared] = useState(null); // what Reset removed, for Undo

  const set = (patch) => {
    setCleared(null);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const setPhoto = (id, patch) =>
    setDraft((d) => ({ ...d, photos: d.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const room = MAX_PHOTOS - draft.photos.length;

  const addFiles = (files) => {
    const list = [...files].slice(0, Math.max(0, room));
    const items = list.map((file) => photoItem({ name: file.name }));
    setCleared(null);
    setDraft((d) => ({ ...d, photos: [...d.photos, ...items] }));
    items.forEach((item, i) => {
      uploadToCloudinary(list[i], { onProgress: (progress) => setPhoto(item.id, { progress }) })
        .then((url) => setPhoto(item.id, { url }))
        .catch((err) => setPhoto(item.id, { error: err.message || "Upload failed." }));
    });
  };

  const dropPhoto = (id) => setDraft((d) => ({ ...d, photos: d.photos.filter((p) => p.id !== id) }));

  // Resolves to an error message, or "" when the link was added. The photo takes
  // its place straight away, so a post can't go out while its link is checked.
  const addLink = async (raw) => {
    const item = photoItem({ checking: true });
    setCleared(null);
    setDraft((d) => ({ ...d, photos: [...d.photos, item] }));
    const { url, error } = await checkImageLink(raw);
    const repeat = draft.photos.some((p) => p.url === url);
    if (error || repeat) {
      dropPhoto(item.id);
      return error || "That photo is already added.";
    }
    setPhoto(item.id, { url });
    return "";
  };

  const reset = () => {
    // Uploads still running can't be brought back, so Undo keeps the finished ones
    setCleared({ ...draft, photos: draft.photos.filter((p) => p.url) });
    setDraft(BLANK);
  };

  return {
    ...draft,
    room,
    cleared: Boolean(cleared),
    set,
    addFiles,
    addLink,
    removePhoto: (id) => set({ photos: draft.photos.filter((p) => p.id !== id) }),
    reset,
    undo: () => {
      setDraft(cleared);
      setCleared(null);
    },
    // After posting: empty, with nothing to undo
    clear: () => {
      setDraft(BLANK);
      setCleared(null);
    },
    uploading: draft.photos.some((p) => !p.url && !p.error),
    empty: !draft.caption && !draft.place && !draft.trip && !draft.color && !draft.lasts && draft.photos.length === 0,
    ready: Boolean(draft.caption.trim()) && !draft.photos.some((p) => !p.url && !p.error),
    values: () => ({
      caption: draft.caption.trim(),
      destinationTag: draft.place.trim(),
      images: draft.photos.filter((p) => p.url).map((p) => p.url),
      tripId: draft.trip?._id || null,
      color: draft.color,
      ...(draft.lasts !== undefined ? { lasts: draft.lasts } : {}),
    }),
  };
}
