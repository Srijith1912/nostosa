import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button, blockClasses } from "./ui";
import ReportDialog from "./safety/ReportDialog";
import BlockDialog from "./safety/BlockDialog";
import OwnerMenu from "./feed/OwnerMenu";
import PostDialog from "./feed/PostDialog";
import PostPhotos from "./feed/PostPhotos";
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

// A post in the feed, drawn like a thread: the author's picture on the left
// and everything else beside it: the username, when and where, the words
// (cut to eight lines, with "more"), the photos (PostPhotos: one in its own
// shape, several in a row that scrolls sideways), the trip, and like ·
// comment · share · save. A post with no photo can have a colour, a soft
// block behind its words. A photo opens the post large (PostDialog).
// Comments open the same popup on larger screens and a sheet from the bottom
// on phones. onEdit, onDelete and onArchive show in the owner's menu when
// they're passed.
export default function PostCard({ post, user, onLike, saved, onToggleSave, onEdit, onDelete, onArchive, highlight = false }) {
  const comments = usePostComments(post, user);
  const [opened, setOpened] = useState(null); // null, or { photo, shape, comment }
  const [sheet, setSheet] = useState(null); // phones: null, or { focus }
  const gallery = useRef(null);

  const mine = Boolean(user) && post.userId?._id?.toString() === user.id;
  const author = post.userId?._id?.toString();
  const [safety, setSafety] = useState(null); // "report" | "block": the popup open
  const [gone, setGone] = useState(""); // "reported" (the thanks card) | "blocked" (nothing)
  // Blocking them anywhere on the page takes their posts away at once
  useEffect(() => {
    const onBlocked = (e) => e.detail === author && setGone("blocked");
    window.addEventListener("nostosa:blocked", onBlocked);
    return () => window.removeEventListener("nostosa:blocked", onBlocked);
  }, [author]);
  const photos = postPhotos(post);
  const ownerActions = mine ? { onEdit, onArchive, onDelete } : {};
  const at = post.userId?.username ? `@${post.userId.username}` : handleOf(post.userId);
  const otherActions = !mine && user && author ? { onReport: () => setSafety("report"), onBlock: () => setSafety("block"), blockLabel: `Block ${at}` } : {};
  const person = { id: author, name: post.userId?.name, username: post.userId?.username };
  const count = comments.list.length;
  const tint = photos.length === 0 && post.color ? blockClasses(post.color) : "";
  // The popup takes the photo's shape, read from the one already on the card
  const open = (photo = 0, comment = false) =>
    setOpened({ photo, comment, shape: photoShape(gallery.current?.querySelectorAll("img")[photo]) });
  const openComments = (focus) => {
    if (window.matchMedia?.("(max-width: 639px)").matches) setSheet({ focus });
    else open(0, focus);
  };

  const words = post.caption && (
    <Clamped lines="line-clamp-[8]" under={tint || "bg-bg"} className="text-sm leading-[1.45] text-text" onOpen={() => open()}>
      {post.caption}
    </Clamped>
  );

  const popups = (
    <>
      {safety === "report" && (
        <ReportDialog target={{ kind: "post", id: post._id }} who={at} onSent={() => setGone("reported")} onClose={() => setSafety(null)} />
      )}
      {safety === "block" && <BlockDialog person={person} onClose={() => setSafety(null)} />}
    </>
  );
  if (gone === "blocked") return popups;
  if (gone === "reported") {
    return (
      <>
        <section aria-label="Hidden post" className="mx-4 my-3 rounded-card border border-line bg-surface p-4 sm:mx-0">
          <p className="flex items-center gap-2.5 font-semibold">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-teal/15 text-teal-soft light:text-teal-deep">
              <Check size={18} strokeWidth={2.4} />
            </span>
            Thanks for telling us
          </p>
          <p className="mt-2 text-sm text-text-2">This post is hidden for you now, and we'll look at it.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" className="!h-10 !border-coral/60 !text-coral-soft light:!text-coral-deep" onClick={() => setSafety("block")}>
              Block {at}
            </Button>
            <Button variant="ghost" className="!h-10" onClick={() => setGone("")}>Show the post</Button>
          </div>
        </section>
        {popups}
      </>
    );
  }

  return (
    <>
      <article
        id={post._id}
        aria-label={`Post by ${handleOf(post.userId)}`}
        className={`scroll-mt-24 flex gap-2.5 px-4 sm:px-0 pt-3.5 pb-0.5 transition-colors duration-700 ${highlight ? "bg-accent/[0.08]" : ""}`}
      >
        <PostAvatar post={post} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <PostHead post={post} />
            <OwnerMenu post={post} {...ownerActions} {...otherActions} className="-mr-2.5 -mt-2.5" />
          </div>
          {mine && post.hiddenAt && (
            <p className="mt-1.5 inline-flex rounded-full bg-coral/15 px-2.5 py-1 text-[12px] font-semibold text-coral-soft light:text-coral-deep">
              Hidden while we check it
            </p>
          )}
          {words && (tint ? <div className={`mt-2 rounded-2xl px-3.5 py-3 ${tint}`}>{words}</div> : <div className="mt-1.5">{words}</div>)}
          {photos.length > 0 && (
            <div className="mt-2.5">
              <PostPhotos
                photos={photos}
                label={post.destinationTag ? `Open the post, photo from ${post.destinationTag}` : "Open the post, photo"}
                onOpen={(photo) => open(photo)}
                galleryRef={gallery}
                bleed
              />
            </div>
          )}
          {post.trip && (
            <div className="mt-2.5">
              <TripPreview trip={post.trip} />
            </div>
          )}
          <div className="-ml-2.5 mt-0.5">
            <PostActions
              post={post}
              user={user}
              commentCount={count}
              saved={saved}
              onLike={onLike}
              onToggleSave={onToggleSave}
              onComment={() => openComments(true)}
              small
            />
          </div>
          {count > 1 && (
            <button
              type="button"
              onClick={() => openComments(false)}
              className="-mt-1.5 mb-1 min-h-[36px] text-left text-[13px] text-text-muted hover:text-text"
            >
              View all {count} comments
            </button>
          )}
        </div>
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
      {popups}
    </>
  );
}
