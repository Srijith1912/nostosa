import { useEffect, useRef, useState } from "react";
import { blockClasses } from "./ui";
import OwnerMenu from "./feed/OwnerMenu";
import PhotoCarousel, { PhotoDots } from "./feed/PhotoCarousel";
import PostDialog from "./feed/PostDialog";
import TripPreview from "./feed/TripPreview";
import usePostComments from "./feed/usePostComments";
import { CommentsSheet } from "./feed/Comments";
import { PostActions, PostAvatar, PostHead } from "./feed/PostParts";
import { handleOf, photoShape, postPhotos } from "../utils/posts";

// Words cut to a few lines, with "more" to read the rest. `under` is the
// background behind the words, so "more" can sit over the cut-off end.
function Clamped({ lines, under = "bg-bg", className, onOpen, children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || open || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, [open]);
  return (
    <div className="relative">
      <p
        ref={ref}
        onClick={() => {
          if (window.getSelection()?.toString()) return;
          if (cut && !open) setOpen(true);
          else onOpen?.();
        }}
        className={`cursor-pointer whitespace-pre-wrap break-words ${open ? "" : lines} ${className}`}
      >
        {children}
      </p>
      {cut && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute bottom-0 right-0 bg-bg text-[13px] font-semibold text-text-muted hover:text-text after:absolute after:-inset-x-2 after:-inset-y-3"
        >
          <span className={`block pl-1 ${under === "bg-bg" ? "" : under}`}>… more</span>
        </button>
      )}
    </div>
  );
}

// A post in the feed, with no box: the author line, the photo edge to edge
// (column wide on larger screens), the actions under it, then the caption
// cut to two lines. A post with no photo is drawn like a thread: the picture
// on the left, the words beside it, on the post's colour if it has one.
// The photo opens the post large (PostDialog). Comments open the same
// popup on larger screens and a sheet from the bottom on phones.
// onEdit, onDelete and onArchive show in the owner's menu when they're passed.
export default function PostCard({ post, user, onLike, saved, onToggleSave, onEdit, onDelete, onArchive, highlight = false }) {
  const comments = usePostComments(post, user);
  const [opened, setOpened] = useState(null); // null, or { photo, shape, comment }
  const [sheet, setSheet] = useState(null); // phones: null, or { focus }
  const [index, setIndex] = useState(0);
  const gallery = useRef(null);

  const mine = Boolean(user) && post.userId?._id?.toString() === user.id;
  const photos = postPhotos(post);
  const ownerActions = mine ? { onEdit, onArchive, onDelete } : {};
  const count = comments.list.length;
  // The popup takes the photo's shape, read from the one already on the card
  const open = (photo = 0, comment = false) =>
    setOpened({ photo, comment, shape: photoShape(gallery.current?.querySelectorAll("img")[photo]) });
  const openComments = (focus) => {
    if (window.matchMedia?.("(max-width: 639px)").matches) setSheet({ focus });
    else open(0, focus);
  };

  const actions = (small) => (
    <PostActions
      post={post}
      user={user}
      commentCount={count}
      saved={saved}
      onLike={onLike}
      onToggleSave={onToggleSave}
      onComment={() => openComments(true)}
      middle={small ? null : <PhotoDots count={photos.length} current={index} />}
      small={small}
    />
  );
  const allComments = count > 0 && (
    <button
      type="button"
      onClick={() => openComments(false)}
      className="min-h-[36px] text-left text-[13px] text-text-muted hover:text-text"
    >
      {count === 1 ? "View 1 comment" : `View all ${count} comments`}
    </button>
  );

  return (
    <>
      <article
        id={post._id}
        aria-label={`Post by ${handleOf(post.userId)}`}
        className={`scroll-mt-24 transition-colors duration-700 ${highlight ? "bg-accent/[0.08]" : ""}`}
      >
        {photos.length > 0 ? (
          <div className="py-2">
            <div className="flex items-center gap-2.5 pl-4 pr-1.5 sm:px-0 py-1.5">
              <PostAvatar post={post} size={34} />
              <PostHead post={post} />
              <OwnerMenu post={post} {...ownerActions} className="sm:-mr-2" />
            </div>
            <div ref={gallery} className="sm:overflow-hidden sm:rounded-card">
              <PhotoCarousel
                photos={photos}
                label={post.destinationTag ? `Open the post, photo from ${post.destinationTag}` : "Open the post, photo"}
                onOpen={(photo) => open(photo)}
                dotsBelow
                onIndex={setIndex}
                className="aspect-[4/5] sm:aspect-square"
              />
            </div>
            <div className="px-1.5 sm:-mx-2.5 sm:px-0 pt-1">{actions(false)}</div>
            <div className="px-4 sm:px-0 space-y-1.5">
              <Clamped lines="line-clamp-2" className="text-sm leading-[1.4] text-text-2" onOpen={() => open()}>
                <span className="font-bold text-text">{handleOf(post.userId)}</span> {post.caption}
              </Clamped>
              {post.trip && <TripPreview trip={post.trip} />}
              {allComments}
            </div>
          </div>
        ) : (
          <div className="flex gap-3 px-4 sm:px-0 py-3.5">
            <PostAvatar post={post} size={36} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-start gap-2">
                <PostHead post={post} />
                <OwnerMenu post={post} {...ownerActions} className="-mr-2.5 -mt-2.5" />
              </div>
              {post.color ? (
                <div className={`rounded-2xl px-3.5 py-3 ${blockClasses(post.color)}`}>
                  <Clamped lines="line-clamp-[8]" under={blockClasses(post.color)} className="text-[15px] leading-[1.45] text-text" onOpen={() => open()}>
                    {post.caption}
                  </Clamped>
                </div>
              ) : (
                <Clamped lines="line-clamp-[8]" className="text-[15px] leading-[1.45] text-text" onOpen={() => open()}>
                  {post.caption}
                </Clamped>
              )}
              {post.trip && <TripPreview trip={post.trip} />}
              <div className="-ml-2.5">{actions(true)}</div>
              {allComments}
            </div>
          </div>
        )}
      </article>

      {opened && (
        <PostDialog
          post={post}
          user={user}
          mine={mine}
          startPhoto={opened.photo}
          shape={opened.shape}
          focusComment={opened.comment}
          saved={saved}
          onLike={onLike}
          onToggleSave={onToggleSave}
          comments={comments}
          ownerActions={ownerActions}
          onClose={() => setOpened(null)}
        />
      )}
      {sheet && (
        <CommentsSheet post={post} user={user} mine={mine} comments={comments} focus={sheet.focus} onClose={() => setSheet(null)} />
      )}
    </>
  );
}
