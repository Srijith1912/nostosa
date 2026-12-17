import { useState } from "react";
import { addComment, deleteComment, toggleCommentLike } from "../../services/postService";
import { toggleId } from "../../utils/posts";

// A post's comments and what you can do with them. Kept by whatever shows the
// post (a feed card, a profile tile) rather than by its popup, so the count
// there stays right. add() throws when it fails; the others undo themselves.
export default function usePostComments(post, user) {
  const [list, setList] = useState(post.comments || []);
  return {
    list,
    add: async (text) => {
      const added = await addComment(post._id, text);
      setList((c) => [...c, added]);
    },
    remove: async (id) => {
      const before = list;
      setList((c) => c.filter((x) => x._id !== id));
      try {
        await deleteComment(post._id, id);
      } catch {
        setList(before);
      }
    },
    like: async (id) => {
      const flip = () => setList((c) => c.map((x) => (x._id === id ? { ...x, likes: toggleId(x.likes, user?.id) } : x)));
      flip();
      try {
        await toggleCommentLike(post._id, id);
      } catch {
        flip();
      }
    },
  };
}
