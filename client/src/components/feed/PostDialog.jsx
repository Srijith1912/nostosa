import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { Heart, Trash2 } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Dialog, boxClasses, colorForSeed, labelClasses } from "../ui";
import OwnerMenu from "./OwnerMenu";
import PhotoCarousel from "./PhotoCarousel";
import TripPreview from "./TripPreview";
import { PlaceTag, PostActions, PostAuthor } from "./PostParts";
import { formatCount, formatPostTime, hasId, photoShape, postPhotos } from "../../utils/posts";

function Comment({ comment, user, canDelete, onLike, onDelete }) {
  const author = comment.userId || {};
  const liked = hasId(comment.likes, user?.id);
  const likes = comment.likes?.length || 0;
  const avatar = <Avatar name={author.name || "Traveller"} src={author.profilePicture} seed={author._id} size={30} />;
  return (
    <li className="flex items-start gap-2.5">
      {author._id ? (
        <Link to={`/profile/${author._id}`} aria-label={author.name} className="pt-1.5">
          {avatar}
        </Link>
      ) : (
        <span className="pt-1.5">{avatar}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl bg-raised px-3.5 py-2.5">
          <p className="text-[13px] text-text-muted">
            <span className="font-semibold text-text">{author._id === user?.id ? "You" : author.name || "Traveller"}</span>{" "}
            {formatPostTime(comment.createdAt)}
          </p>
          <p className="text-[15px] leading-relaxed text-text whitespace-pre-wrap break-words">{comment.text}</p>
        </div>
        <div className="flex">
          <button
            type="button"
            onClick={() => onLike(comment._id)}
            aria-pressed={liked}
            aria-label={`Like this comment, ${likes} ${likes === 1 ? "like" : "likes"}`}
            className={`inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-full text-[13px] font-semibold transition hover:bg-raised ${
              liked ? "text-blossom-soft light:text-blossom-deep" : "text-text-muted"
            }`}
          >
            <Heart size={15} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
            {likes > 0 ? formatCount(likes) : "Like"}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(comment._id)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-[13px] font-semibold text-text-muted hover:bg-raised transition"
            >
              <Trash2 size={15} aria-hidden="true" />
              Delete
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

const onResize = (cb) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const readSize = () => `${window.innerWidth}x${window.innerHeight}`;

const SIDE = 390; // the column with the story and its comments
const WIDE = 900; // from here it stands beside the photo, below that under it

// The popup is cut to its photo: the height comes from the screen, the width
// from the photo's shape, so there's nothing to pad. Only very long or very
// tall photos are trimmed a little.
function photoBox(size, shape) {
  const [w, h] = size.split("x").map(Number);
  if (w < WIDE) {
    const width = w >= 640 ? w - 48 : w;
    return { stacked: true, width, height: Math.min(width / shape, h * 0.6) };
  }
  const widest = Math.min(w - 48, 1480) - SIDE;
  let height = Math.min(h * 0.88, 820);
  let width = height * shape;
  if (width > widest) {
    width = widest;
    height = Math.max(width / shape, Math.min(460, h * 0.88));
  }
  return { stacked: false, width: Math.max(width, 400), height };
}

// The shape of a photo the page hasn't loaded yet
function useShape(known, src) {
  const [found, setFound] = useState(null);
  useEffect(() => {
    if (known || !src) return undefined;
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => setFound(photoShape(img));
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [known, src]);
  return known || found || 4 / 3;
}

// A post opened large: its photos, or its words on a colour, beside the story
// and its comments (a sheet from the bottom on phones). `comments` comes from
// usePostComments, kept by whatever opened this. `ownerActions` are the owner
// menu's handlers; `shape` is the first photo's, when it's already
// known. `color` is the label colour behind the words when the author didn't
// choose one.
export default function PostDialog({ post, user, mine, startPhoto = 0, shape, color, focusComment = false, saved, onLike, onToggleSave, comments, ownerActions, onClose }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null); // the comment id being confirmed
  const photos = postPhotos(post);
  const size = useSyncExternalStore(onResize, readSize);
  const box = photoBox(size, useShape(shape, photos[startPhoto]));
  const long = post.caption.length > 220;

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      await comments.add(text.trim());
      setText("");
    } catch {
      setError("Couldn't post your comment. Try again.");
    } finally {
      setSending(false);
    }
  };

  const focusInput = () => document.getElementById(`comment-${post._id}`)?.focus();

  return (
    <Dialog
      label={`Post by ${post.userId?.name || "a Voyager"}`}
      onClose={onClose}
      className={`!max-w-none ${box.stacked ? "" : "!w-auto !max-h-none !overflow-hidden flex"}`}
    >
      {photos.length > 0 ? (
        <PhotoCarousel
          photos={photos}
          label={post.destinationTag ? `Photo from ${post.destinationTag}` : "Photo"}
          start={startPhoto}
          frame={box.width / box.height}
          style={box.stacked ? { height: box.height } : { width: box.width, height: box.height }}
          className="shrink-0"
        />
      ) : (
        <div
          style={box.stacked ? undefined : { width: 480, height: Math.min(box.height, 600) }}
          className={`flex shrink-0 overflow-y-auto scrollbar-thin p-7 pt-16 sm:p-10 ${labelClasses(post.color || color || colorForSeed(post._id)).tint}`}
        >
          <p className={`m-auto w-full font-display font-semibold whitespace-pre-wrap break-words ${long ? "text-lg sm:text-xl leading-relaxed" : "text-2xl sm:text-[32px] leading-snug sm:leading-[1.25]"}`}>
            {post.caption}
          </p>
        </div>
      )}
      <div
        style={box.stacked ? undefined : { width: SIDE, height: photos.length ? box.height : Math.min(box.height, 600) }}
        className={`min-h-0 flex flex-col ${photos.length ? boxClasses(post.color) : ""}`}
        onClick={(e) => e.target.closest("a") && onClose()}
      >
        <div className={`min-h-0 flex-1 scrollbar-thin p-5 pb-3 ${box.stacked ? "" : "overflow-y-auto"}`}>
          <div className={`flex items-center gap-1 ${box.stacked ? "" : "pr-11"}`}>
            <div className="min-w-0 flex-1">
              <PostAuthor post={post} mine={mine} />
            </div>
            <OwnerMenu post={post} {...ownerActions} />
          </div>
          {photos.length > 0 && (
            <p className="mt-3 text-base leading-relaxed text-text whitespace-pre-wrap break-words">{post.caption}</p>
          )}
          {post.destinationTag && (
            <div className="mt-1.5">
              <PlaceTag place={post.destinationTag} />
            </div>
          )}
          {post.trip && <TripPreview trip={post.trip} className="mt-2" />}
          <div className="mt-3 border-y border-line-soft px-2.5 py-0.5">
            <PostActions
              post={post}
              user={user}
              commentCount={comments.list.length}
              saved={saved}
              onLike={onLike}
              onToggleSave={onToggleSave}
              onComment={focusInput}
            />
          </div>
          {comments.list.length === 0 ? (
            <p className="mt-4 text-sm text-text-muted">No comments yet. Be the first.</p>
          ) : (
            <ul aria-label="Comments" className="mt-4 space-y-1">
              {comments.list.map((c) => (
                <Comment
                  key={c._id}
                  comment={c}
                  user={user}
                  canDelete={Boolean(user) && (c.userId?._id?.toString() === user.id || mine)}
                  onLike={comments.like}
                  onDelete={setDeleting}
                />
              ))}
            </ul>
          )}
        </div>
        <form onSubmit={send} className="sticky bottom-0 border-t border-line-soft bg-surface p-4">
          <div className="flex items-center gap-2">
            <input
              id={`comment-${post._id}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              aria-label="Add a comment"
              placeholder="Add a comment…"
              autoComplete="off"
              data-autofocus={focusComment || undefined}
              className="min-w-0 flex-1 h-11 rounded-full border border-line bg-bg px-4 text-[15px] text-text placeholder:text-text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
            <Button type="submit" variant="secondary" disabled={!text.trim() || sending}>
              {sending ? "Posting…" : "Post"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">
              {error}
            </p>
          )}
        </form>
      </div>
      {deleting && (
        <ConfirmDialog
          title="Delete this comment?"
          body="This can't be undone."
          confirmLabel="Delete comment"
          onConfirm={() => comments.remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </Dialog>
  );
}
