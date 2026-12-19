import { useState } from "react";
import { Heart, Images, MapPin, MessageCircle } from "lucide-react";
import { labelClasses } from "../ui";
import PostDialog from "../feed/PostDialog";
import usePostComments from "../feed/usePostComments";
import { formatCount, photoShape, postPhotos } from "../../utils/posts";

// A post as a square: its photo, or its words on a colour (the one the author
// chose, else `color`). Opens the same popup
// as the feed, which also has the owner's menu.
export default function PostTile({ post, user, color, saved, actions }) {
  const comments = usePostComments(post, user);
  const [opened, setOpened] = useState(null); // null, or { shape }
  const [broken, setBroken] = useState(false);
  const photos = postPhotos(post);
  const photo = !broken && photos[0];
  const look = labelClasses(post.color || color);
  const mine = post.userId?._id?.toString() === user.id;

  return (
    <>
      <button
        type="button"
        onClick={(e) => setOpened({ shape: photoShape(e.currentTarget.querySelector("img")) })}
        aria-label={`Open post: ${post.caption}`}
        className="group/tile relative block aspect-square w-full overflow-hidden rounded-[22px] bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {photo ? (
          <>
            <img
              src={photo}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/tile:scale-[1.05]"
            />
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0D1020]/80 to-transparent" />
            {photos.length > 1 && <Images size={20} aria-hidden="true" className="absolute right-3.5 top-3.5 text-[#FFFFFF] drop-shadow" />}
          </>
        ) : (
          <span className={`absolute inset-0 p-4 transition group-hover/tile:brightness-110 sm:p-5 ${look.tint}`}>
            <span className="line-clamp-5 break-words font-display text-[15px] font-semibold leading-snug sm:line-clamp-6 sm:text-xl sm:leading-snug">{post.caption}</span>
          </span>
        )}
        <span className={`absolute inset-x-4 bottom-3.5 flex items-center gap-3 text-[13px] font-semibold ${photo ? "text-[#FFFFFF]" : look.text}`}>
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            {post.destinationTag && (
              <>
                <MapPin size={14} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{post.destinationTag}</span>
              </>
            )}
          </span>
          <span className="flex items-center gap-2.5 transition sm:translate-y-1 sm:opacity-0 sm:group-hover/tile:translate-y-0 sm:group-hover/tile:opacity-100 sm:group-focus-visible/tile:translate-y-0 sm:group-focus-visible/tile:opacity-100">
            <span className="flex items-center gap-1">
              <Heart size={14} aria-hidden="true" />
              {formatCount(post.likes?.length || 0)}
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              <MessageCircle size={14} aria-hidden="true" />
              {formatCount(comments.list.length)}
            </span>
          </span>
        </span>
      </button>

      {opened && (
        <PostDialog
          post={post}
          user={user}
          mine={mine}
          shape={opened.shape}
          color={color}
          saved={saved}
          onLike={actions.onLike}
          onToggleSave={actions.onToggleSave}
          comments={comments}
          ownerActions={mine ? { onEdit: actions.onEdit, onArchive: actions.onArchive, onDelete: actions.onDelete } : {}}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  );
}
