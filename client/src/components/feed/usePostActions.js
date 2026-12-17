import { useState } from "react";
import { deletePost, editPost, likePost, toggleArchivePost, toggleSavePost } from "../../services/postService";
import { toggleId } from "../../utils/posts";

// What you can do with posts, on a page that keeps several lists of them
// ({ name: [posts], null while loading, or "error" }). Each change shows at
// once in every list, and is undone if the server refuses it.
export default function usePostActions(user, lists, setLists) {
  const [savedIds, setSavedIds] = useState(() => new Set(user?.savedPosts || []));

  // fn returns the new list
  const updateLists = (fn) =>
    setLists((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Array.isArray(v) ? fn(v) : v])));

  const onLike = async (postId) => {
    const flip = () => updateLists((posts) => posts.map((p) => (p._id === postId ? { ...p, likes: toggleId(p.likes, user.id) } : p)));
    flip();
    try {
      await likePost(postId);
    } catch {
      flip();
    }
  };

  const onToggleSave = async (postId) => {
    const flip = () =>
      setSavedIds((ids) => {
        const next = new Set(ids);
        if (!next.delete(postId)) next.add(postId);
        return next;
      });
    flip();
    try {
      await toggleSavePost(postId);
    } catch {
      flip();
    }
  };

  // Deleting and archiving both take the post off the page
  const removeWith = (request) => async (postId) => {
    const before = lists;
    updateLists((posts) => posts.filter((p) => p._id !== postId));
    try {
      await request(postId);
      return true;
    } catch {
      setLists(before);
      return false;
    }
  };

  // Throws on failure; the edit dialog shows the error
  const onEdit = async (postId, updates) => {
    const updated = await editPost(postId, updates);
    updateLists((posts) => posts.map((p) => (p._id === postId ? updated : p)));
  };

  return { savedIds, setSavedIds, onLike, onToggleSave, onEdit, onDelete: removeWith(deletePost), onArchive: removeWith(toggleArchivePost) };
}
