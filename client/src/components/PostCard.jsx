import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Card, ConfirmDialog } from "./ui";
import EditPostDialog from "./feed/EditPostDialog";
import PhotoCarousel from "./feed/PhotoCarousel";
import PostDialog from "./feed/PostDialog";
import TripPreview from "./feed/TripPreview";
import { PlaceTag, PostActions, PostAuthor } from "./feed/PostParts";
import { addComment, deleteComment, toggleCommentLike } from "../services/postService";
import { postPhotos, toggleId } from "../utils/posts";

function OwnerMenu({ archived, onEdit, onArchive, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = (label, Icon, action, look = "text-text") =>
    action && (
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          action();
        }}
        className={`w-full min-h-[44px] flex items-center gap-3 px-4 text-sm font-medium hover:bg-raised ${look}`}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </button>
    );

  return (
    <div ref={ref} className="relative shrink-0 -mr-2">
      <button
        type="button"
        aria-label="Post options"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-11 h-11 rounded-full inline-flex items-center justify-center text-text-muted hover:bg-raised hover:text-text transition"
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-44 rounded-field border border-line bg-surface py-1.5 shadow-float">
          {item("Edit", Pencil, onEdit)}
          {archived ? item("Unarchive", ArchiveRestore, onArchive) : item("Archive", Archive, onArchive)}
          {item("Delete", Trash2, onDelete, "text-coral-soft light:text-coral-deep")}
        </div>
      )}
    </div>
  );
}

// A post in the feed, on a profile or in Saved. The photo, the caption and the
// comment button all open it large (PostDialog), which is where comments live.
// onEdit, onDelete and onArchive show in the owner's menu when they're passed.
export default function PostCard({ post, user, onLike, saved, onToggleSave, onEdit, onDelete, onArchive, highlight = false }) {
  const [comments, setComments] = useState(post.comments || []);
  const [opened, setOpened] = useState(null); // null, or { photo, comment }
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const mine = Boolean(user) && post.userId?._id?.toString() === user.id;
  const photos = postPhotos(post);

  // Kept here rather than in the dialog, so the card's count stays right
  const commentState = {
    list: comments,
    add: async (text) => {
      const added = await addComment(post._id, text);
      setComments((c) => [...c, added]);
    },
    remove: async (id) => {
      const before = comments;
      setComments((c) => c.filter((x) => x._id !== id));
      try {
        await deleteComment(post._id, id);
      } catch {
        setComments(before);
      }
    },
    like: async (id) => {
      const flip = () => setComments((c) => c.map((x) => (x._id === id ? { ...x, likes: toggleId(x.likes, user?.id) } : x)));
      flip();
      try {
        await toggleCommentLike(post._id, id);
      } catch {
        flip();
      }
    },
  };

  return (
    <>
      <Card
        as="article"
        id={post._id}
        className={`!overflow-visible scroll-mt-24 transition-shadow duration-500 ${highlight ? "ring-2 ring-accent ring-offset-4 ring-offset-bg" : ""}`}
      >
        <div className="p-4 sm:p-5 !pb-0 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <PostAuthor post={post} mine={mine} />
          </div>
          <div className="hidden sm:block min-w-0 max-w-[50%]">
            <PlaceTag place={post.destinationTag} />
          </div>
          {mine && (onEdit || onDelete || onArchive) && (
            <OwnerMenu
              archived={post.isArchived}
              onEdit={onEdit && (() => setEditing(true))}
              onArchive={onArchive && (() => onArchive(post._id))}
              onDelete={onDelete && (() => setConfirming(true))}
            />
          )}
        </div>

        <div className="px-4 sm:px-5 pt-3">
          {/* Opening on a click here is a shortcut; the comment button does the same */}
          <p
            onClick={() => {
              if (!window.getSelection()?.toString()) setOpened({ photo: 0 });
            }}
            className="cursor-pointer text-base leading-relaxed text-text whitespace-pre-wrap break-words"
          >
            {post.caption}
          </p>
          <div className="sm:hidden">
            <PlaceTag place={post.destinationTag} />
          </div>
        </div>

        {photos.length > 0 && (
          <PhotoCarousel
            photos={photos}
            label={post.destinationTag ? `Open the post, photo from ${post.destinationTag}` : "Open the post, photo"}
            onOpen={(photo) => setOpened({ photo })}
            className="mt-3 aspect-[4/3] sm:aspect-[16/10]"
          />
        )}

        <div className="px-4 sm:px-5 pt-2 pb-2">
          {post.trip && <TripPreview trip={post.trip} className="mt-2 mb-1" />}
          <PostActions
            post={post}
            user={user}
            commentCount={comments.length}
            saved={saved}
            onLike={onLike}
            onToggleSave={onToggleSave}
            onComment={() => setOpened({ photo: 0, comment: true })}
          />
        </div>
      </Card>

      {opened && (
        <PostDialog
          post={post}
          user={user}
          mine={mine}
          startPhoto={opened.photo}
          focusComment={opened.comment}
          saved={saved}
          onLike={onLike}
          onToggleSave={onToggleSave}
          comments={commentState}
          onClose={() => setOpened(null)}
        />
      )}
      {editing && <EditPostDialog post={post} onClose={() => setEditing(false)} onSave={(updates) => onEdit(post._id, updates)} />}
      {confirming && (
        <ConfirmDialog
          title="Delete this post?"
          body="Its comments go with it, and it can't be undone. To just hide it, archive it instead."
          confirmLabel="Delete post"
          onConfirm={() => onDelete(post._id)}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
