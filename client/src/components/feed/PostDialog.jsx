import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Trash2 } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Dialog } from "../ui";
import PhotoCarousel from "./PhotoCarousel";
import TripPreview from "./TripPreview";
import { PlaceTag, PostActions, PostAuthor } from "./PostParts";
import { formatCount, formatPostTime, hasId, postPhotos } from "../../utils/posts";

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

// A post opened large: photos on the left, the story and its comments on the
// right (a sheet from the bottom on phones). `comments` is the state and
// handlers kept by PostCard, so the card's count stays right.
export default function PostDialog({ post, user, mine, startPhoto = 0, focusComment = false, saved, onLike, onToggleSave, comments, onClose }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null); // the comment id being confirmed
  const photos = postPhotos(post);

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
      className={photos.length ? "max-w-5xl md:overflow-hidden md:grid md:grid-cols-[1.25fr_1fr] md:grid-rows-[minmax(0,1fr)] md:h-[min(700px,88dvh)]" : "max-w-xl"}
    >
      {photos.length > 0 && (
        <PhotoCarousel
          photos={photos}
          label={post.destinationTag ? `Photo from ${post.destinationTag}` : "Photo"}
          start={startPhoto}
          contain
          className="h-[min(300px,40dvh)] sm:h-[360px] md:h-full"
        />
      )}
      <div className="min-h-0 flex flex-col">
        <div className="min-h-0 flex-1 md:overflow-y-auto scrollbar-thin p-5 pb-3">
          <div className="pr-12">
            <PostAuthor post={post} mine={mine} />
          </div>
          <p className="mt-3 text-base leading-relaxed text-text whitespace-pre-wrap break-words">{post.caption}</p>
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
