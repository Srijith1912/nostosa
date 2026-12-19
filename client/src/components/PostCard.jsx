import { useRef, useState } from "react";
import { Card, boxClasses } from "./ui";
import OwnerMenu from "./feed/OwnerMenu";
import PhotoCarousel from "./feed/PhotoCarousel";
import PostDialog from "./feed/PostDialog";
import TripPreview from "./feed/TripPreview";
import usePostComments from "./feed/usePostComments";
import { PlaceTag, PostActions, PostAuthor } from "./feed/PostParts";
import { photoShape, postPhotos } from "../utils/posts";

// A post in the feed. The photo, the caption and the
// comment button all open it large (PostDialog), which is where comments live.
// onEdit, onDelete and onArchive show in the owner's menu when they're passed.
export default function PostCard({ post, user, onLike, saved, onToggleSave, onEdit, onDelete, onArchive, highlight = false }) {
  const comments = usePostComments(post, user);
  const [opened, setOpened] = useState(null); // null, or { photo, shape, comment }
  const gallery = useRef(null);

  const mine = Boolean(user) && post.userId?._id?.toString() === user.id;
  const photos = postPhotos(post);
  const ownerActions = mine ? { onEdit, onArchive, onDelete } : {};
  // The popup takes the photo's shape, read from the one already on the card
  const open = (photo = 0, comment = false) =>
    setOpened({ photo, comment, shape: photoShape(gallery.current?.querySelectorAll("img")[photo]) });

  return (
    <>
      <Card
        as="article"
        id={post._id}
        className={`!overflow-visible scroll-mt-24 transition-shadow duration-500 ${boxClasses(post.color)} ${highlight ? "ring-2 ring-accent ring-offset-4 ring-offset-bg" : ""}`}
      >
        <div className="p-4 sm:p-5 !pb-0 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <PostAuthor post={post} mine={mine} />
          </div>
          <div className="hidden sm:block min-w-0 max-w-[50%]">
            <PlaceTag place={post.destinationTag} />
          </div>
          <OwnerMenu post={post} {...ownerActions} className="-mr-2" />
        </div>

        <div className="px-4 sm:px-5 pt-3">
          {/* Opening on a click here is a shortcut; the comment button does the same */}
          <p
            onClick={() => {
              if (!window.getSelection()?.toString()) open();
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
          <div ref={gallery}>
            <PhotoCarousel
              photos={photos}
              label={post.destinationTag ? `Open the post, photo from ${post.destinationTag}` : "Open the post, photo"}
              onOpen={(photo) => open(photo)}
              className="mt-3 aspect-[4/3] sm:aspect-[16/10]"
            />
          </div>
        )}

        <div className="px-4 sm:px-5 pt-2 pb-2">
          {post.trip && <TripPreview trip={post.trip} className="mt-2 mb-1" />}
          <PostActions
            post={post}
            user={user}
            commentCount={comments.list.length}
            saved={saved}
            onLike={onLike}
            onToggleSave={onToggleSave}
            onComment={() => open(0, true)}
          />
        </div>
      </Card>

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
    </>
  );
}
