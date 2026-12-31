import { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Check, Heart, Link2, MapPin, MessageCircle, Timer } from "lucide-react";
import { Avatar, colorForSeed, labelClasses } from "../ui";
import { formatCount, formatPostTime, goneIn, handleOf, hasId, shortPostTime } from "../../utils/posts";

// Pieces shared by the feed post (PostCard) and the open post (PostDialog).


// A link to someone's profile, or plain text once the account is gone
function ToProfile({ author, className, children, ...rest }) {
  return author?._id ? (
    <Link to={`/profile/${author._id}`} className={className} {...rest}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

export function PostAvatar({ post, size = 36 }) {
  const author = post.userId;
  return (
    <ToProfile author={author} aria-label={author?._id ? handleOf(author) : undefined} className="shrink-0 rounded-full">
      <Avatar name={author?.name || "Traveller"} src={author?.profilePicture} seed={author?._id} size={size} />
    </ToProfile>
  );
}

// " · ⏱ Gone in 3h" on a post that disappears
function GoneIn({ post }) {
  const left = goneIn(post.expiresAt);
  if (!left) return null;
  return (
    <span className="text-text-muted" title="This post disappears by itself">
      {" · "}
      <Timer size={12} aria-hidden="true" className="inline -mt-0.5" /> {left}
    </span>
  );
}

// The feed's author line: the username and how long ago, with the place in
// small type under it (it opens Explore with the place filled in)
export function PostHead({ post }) {
  const author = post.userId;
  const place = post.destinationTag;
  return (
    <div className="min-w-0 flex-1 leading-tight">
      <p className="truncate text-sm text-text">
        <ToProfile author={author} className="font-semibold hover:underline underline-offset-4">
          {handleOf(author)}
        </ToProfile>{" "}
        <time dateTime={post.createdAt} title={formatPostTime(post.createdAt)} className="text-text-muted">
          {shortPostTime(post.createdAt)}
          {post.editedAt ? ", edited" : ""}
        </time>
        <GoneIn post={post} />
      </p>
      {place && (
        <Link
          to={`/?tag=${encodeURIComponent(place)}`}
          title={`Plan a trip to ${place}`}
          className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-text-muted hover:text-text"
        >
          <MapPin size={12} aria-hidden="true" className="shrink-0" />
          <span className="truncate">{place}</span>
        </Link>
      )}
    </div>
  );
}

// The open post's author: picture, name and when
export function PostAuthor({ post, mine }) {
  const author = post.userId;
  return (
    <ToProfile author={author} className="group/author inline-flex max-w-full items-center gap-3 min-h-[44px] text-left">
      <Avatar name={author?.name || "Traveller"} src={author?.profilePicture} seed={author?._id} size={44} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-text group-hover/author:underline underline-offset-4">
          {mine ? "You" : handleOf(author)}
        </span>
        <span className="block text-[13px] text-text-muted">
          {formatPostTime(post.createdAt)}
          {post.editedAt ? ", edited" : ""}
          <GoneIn post={post} />
        </span>
      </span>
    </ToProfile>
  );
}

// Opens Explore with the place filled in, ready to plan
export function PlaceTag({ place }) {
  if (!place) return null;
  return (
    <Link
      to={`/?tag=${encodeURIComponent(place)}`}
      title={`Plan a trip to ${place}`}
      className="group/place inline-flex items-center max-w-full min-h-[44px]"
    >
      {/* bg-surface keeps the chip readable on a coloured post */}
      <span className="inline-flex min-w-0 rounded-full bg-surface">
        <span
          className={`inline-flex items-center gap-1.5 min-w-0 h-8 px-3 rounded-full text-[13px] font-semibold transition group-hover/place:brightness-110 ${labelClasses(colorForSeed(place)).tint}`}
        >
          <MapPin size={14} strokeWidth={2.25} aria-hidden="true" className="shrink-0" />
          <span className="truncate">{place}</span>
        </span>
      </span>
    </Link>
  );
}

// Like (with the count), comment (with the count), share and save. small: the
// feed's quieter row, all four together; otherwise (the open post) save sits
// on the right.
export function PostActions({ post, user, commentCount, saved, onLike, onToggleSave, onComment, small = false }) {
  const [popping, setPopping] = useState(false);
  const [shared, setShared] = useState("");
  const liked = hasId(post.likes, user?.id);
  const likes = post.likes?.length || 0;
  const icon = small ? 20 : 24;
  const button = `inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 rounded-full font-semibold transition hover:bg-raised ${
    small ? "text-[13px]" : "text-sm"
  }`;
  const idle = small ? "text-text-2 hover:text-text" : "text-text hover:text-text";

  const like = () => {
    setPopping(true);
    setTimeout(() => setPopping(false), 450);
    onLike(post._id);
  };
  const share = async () => {
    const url = `${window.location.origin}/feed#${post._id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShared("Link copied");
    } catch {
      setShared("Couldn't copy");
    }
    setTimeout(() => setShared(""), 2000);
  };

  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={like}
        aria-pressed={liked}
        aria-label={`Like, ${likes} ${likes === 1 ? "like" : "likes"}`}
        className={`${button} ${liked ? "text-coral light:text-coral-deep" : idle}`}
      >
        <Heart size={icon} fill={liked ? "currentColor" : "none"} className={popping ? "heart-burst" : ""} aria-hidden="true" />
        {likes > 0 && formatCount(likes)}
      </button>
      <button
        type="button"
        onClick={onComment}
        aria-label={commentCount ? `Comments, ${commentCount}` : "Add a comment"}
        className={`${button} ${idle}`}
      >
        <MessageCircle size={icon - 1} aria-hidden="true" />
        {commentCount > 0 && formatCount(commentCount)}
      </button>
      <button type="button" onClick={share} aria-label="Copy a link to this post" className={`${button} ${idle}`}>
        {shared === "Link copied" ? <Check size={icon - 2} aria-hidden="true" /> : <Link2 size={icon - 2} aria-hidden="true" />}
        <span role="status" className={shared ? "text-[13px]" : "sr-only"}>
          {shared}
        </span>
      </button>
      {!small && <span className="min-w-0 flex-1" />}
      <button
          type="button"
          onClick={() => onToggleSave(post._id)}
          aria-pressed={saved}
          aria-label="Save post"
          className={`${button} ${saved ? "text-accent light:text-amber-deep" : idle}`}
        >
          <Bookmark size={icon - 2} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
    </div>
  );
}
