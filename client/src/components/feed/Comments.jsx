import { useState } from "react";
import { Link } from "react-router-dom";
import { Flag, Heart, Trash2 } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Dialog } from "../ui";
import ReportDialog from "../safety/ReportDialog";
import { formatCount, handleOf, hasId, shortPostTime } from "../../utils/posts";

function Comment({ comment, user, canDelete, onLike, onDelete, onReport }) {
  const author = comment.userId || {};
  const liked = hasId(comment.likes, user?.id);
  const likes = comment.likes?.length || 0;
  const avatar = <Avatar name={author.name || "Traveller"} src={author.profilePicture} seed={author._id} size={32} />;
  return (
    <li className="flex items-start gap-2.5">
      {author._id ? (
        <Link to={`/profile/${author._id}`} aria-label={handleOf(author)} className="pt-1 shrink-0">
          {avatar}
        </Link>
      ) : (
        <span className="pt-1 shrink-0">{avatar}</span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-text-muted">
          <span className="font-bold text-text">{author._id === user?.id ? "You" : handleOf(author)}</span> · {shortPostTime(comment.createdAt)}
        </p>
        <p className="text-sm leading-snug text-text whitespace-pre-wrap break-words">{comment.text}</p>
        <div className="-ml-2.5 flex">
          <button
            type="button"
            onClick={() => onLike(comment._id)}
            aria-pressed={liked}
            aria-label={`Like this comment, ${likes} ${likes === 1 ? "like" : "likes"}`}
            className={`inline-flex items-center gap-1.5 min-h-[40px] min-w-[44px] px-2.5 rounded-full text-[13px] font-semibold transition hover:bg-raised ${
              liked ? "text-coral light:text-coral-deep" : "text-text-muted"
            }`}
          >
            <Heart size={14} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
            {likes > 0 ? formatCount(likes) : "Like"}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(comment._id)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-full text-[13px] font-semibold text-text-muted hover:bg-raised transition"
            >
              <Trash2 size={14} aria-hidden="true" />
              Delete
            </button>
          )}
          {onReport && (
            <button
              type="button"
              onClick={() => onReport(comment)}
              aria-label={`Report ${handleOf(author)}'s comment`}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-full text-[13px] font-semibold text-text-muted hover:bg-raised transition"
            >
              <Flag size={14} aria-hidden="true" />
              Report
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

// A post's comments and the box to add one. `comments` comes from
// usePostComments. The list scrolls inside `listClass` when the parent gives
// it a height; the box stays at the bottom.
export function Comments({ post, user, mine, comments, focus = false, listClass = "" }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null); // the comment id being confirmed
  const [reporting, setReporting] = useState(null); // the comment being reported
  const [reported, setReported] = useState(() => new Set()); // hidden here once reported
  const shown = comments.list.filter((c) => !reported.has(c._id));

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

  return (
    <>
      <div className={listClass}>
        {shown.length === 0 ? (
          <p className="text-sm text-text-muted">No comments yet. Be the first.</p>
        ) : (
          <ul aria-label="Comments" className="space-y-2">
            {shown.map((c) => (
              <Comment
                key={c._id}
                comment={c}
                user={user}
                canDelete={Boolean(user) && (c.userId?._id?.toString() === user.id || mine)}
                onLike={comments.like}
                onDelete={setDeleting}
                onReport={user && c.userId?._id && c.userId._id.toString() !== user.id ? setReporting : null}
              />
            ))}
          </ul>
        )}
      </div>
      <form onSubmit={send} className="sticky bottom-0 shrink-0 border-t border-line-soft bg-surface p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <input
            id={`comment-${post._id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            aria-label="Add a comment"
            placeholder="Add a comment…"
            autoComplete="off"
            data-autofocus={focus || undefined}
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
      {reporting && (
        <ReportDialog
          target={{ kind: "comment", id: reporting._id, parent: post._id }}
          who={handleOf(reporting.userId)}
          onSent={() => setReported((s) => new Set(s).add(reporting._id))}
          onClose={() => setReporting(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this comment?"
          body="This can't be undone."
          confirmLabel="Delete comment"
          onConfirm={() => comments.remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

// Phones: the comments as a sheet from the bottom, the post staying behind it
export function CommentsSheet({ post, user, mine, comments, focus, onClose }) {
  const count = comments.list.length;
  return (
    <Dialog label="Comments" onClose={onClose} className="max-w-lg h-[78dvh] !overflow-hidden flex flex-col">
      <div className="shrink-0 border-b border-line-soft px-5 pt-2 pb-3 text-center">
        <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line" />
        <h2 className="font-display text-base font-bold text-text">
          Comments{count > 0 && <span className="ml-1.5 font-sans text-sm font-semibold text-text-muted">{count}</span>}
        </h2>
      </div>
      <Comments post={post} user={user} mine={mine} comments={comments} focus={focus} listClass="min-h-0 flex-1 overflow-y-auto scrollbar-thin px-4 py-4" />
    </Dialog>
  );
}
