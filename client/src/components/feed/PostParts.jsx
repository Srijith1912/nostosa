import { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Check, Heart, Link2, MapPin, MessageCircle } from "lucide-react";
import { Avatar, colorForSeed, labelClasses } from "../ui";
import { formatCount, formatPostTime, hasId } from "../../utils/posts";

// Pieces shared by the feed card (PostCard) and the open post (PostDialog).

export function PostAuthor({ post, mine }) {
  const author = post.userId;
  const inside = (
    <>
      <Avatar name={author?.name || "Traveller"} src={author?.profilePicture} seed={author?._id} size={44} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-text group-hover/author:underline underline-offset-4">
          {mine ? "You" : author?.name || "A past Voyager"}
        </span>
        <span className="block text-[13px] text-text-muted">
          {formatPostTime(post.createdAt)}
          {post.editedAt ? ", edited" : ""}
        </span>
      </span>
    </>
  );
  const look = "group/author inline-flex max-w-full items-center gap-3 min-h-[44px] text-left";
  // The account may have been deleted since
  return author?._id ? (
    <Link to={`/profile/${author._id}`} className={look}>
      {inside}
    </Link>
  ) : (
    <span className={look}>{inside}</span>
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

const ACTION =
  "inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-2.5 rounded-full text-sm font-semibold transition";
const IDLE = "text-text-2 hover:bg-raised hover:text-text";

export function PostActions({ post, user, commentCount, saved, onLike, onToggleSave, onComment }) {
  const [popping, setPopping] = useState(false);
  const [shared, setShared] = useState("");
  const liked = hasId(post.likes, user?.id);
  const likes = post.likes?.length || 0;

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
    <div className="flex items-center gap-0.5 -mx-2.5">
      <button
        type="button"
        onClick={like}
        aria-pressed={liked}
        aria-label={`Like, ${likes} ${likes === 1 ? "like" : "likes"}`}
        className={`${ACTION} ${liked ? "text-blossom-soft light:text-blossom-deep" : IDLE}`}
      >
        <Heart size={20} fill={liked ? "currentColor" : "none"} className={popping ? "heart-burst" : ""} aria-hidden="true" />
        {formatCount(likes)}
      </button>
      <button
        type="button"
        onClick={onComment}
        aria-label={commentCount ? `Comments, ${commentCount}` : "Add a comment"}
        className={`${ACTION} ${IDLE}`}
      >
        <MessageCircle size={20} aria-hidden="true" />
        {commentCount > 0 ? formatCount(commentCount) : <span className="hidden sm:inline">Comment</span>}
      </button>
      <button type="button" onClick={share} aria-label="Copy a link to this post" className={`${ACTION} ${IDLE}`}>
        {shared === "Link copied" ? <Check size={20} aria-hidden="true" /> : <Link2 size={20} aria-hidden="true" />}
        <span className={shared ? "" : "hidden sm:inline"} role="status">
          {shared || "Share"}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onToggleSave(post._id)}
        aria-pressed={saved}
        aria-label="Save post"
        className={`ml-auto ${ACTION} ${saved ? "text-sky-soft light:text-sky-deep" : IDLE}`}
      >
        <Bookmark size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
      </button>
    </div>
  );
}
