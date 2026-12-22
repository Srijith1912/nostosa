import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Avatar } from "../ui";
import PostForm from "./PostForm";
import { cloudinaryConfigured } from "../../utils/cloudinary";

// The top of the feed: your picture, a one-line "Share a moment from a trip"
// box and a photo button. Either opens the New post form (PostForm), full
// screen on phones; the photo button picks photos first.
// onCreate(values) posts it and throws if that fails; the words are kept then.
// start: a trip and place to begin with ("Post a photo" on My trips); the form
// opens with it. onClose: the form was closed, posted or not.
export default function Composer({ user, placeholder, onCreate, start, onClose }) {
  const [open, setOpen] = useState(() => (start ? {} : null)); // null, or { files, panel }
  const fileRef = useRef(null);

  const close = () => {
    setOpen(null);
    onClose?.();
  };
  const pickPhotos = () => {
    if (cloudinaryConfigured) fileRef.current?.click();
    else setOpen({ panel: "photo" }); // no uploads here: paste a link instead
  };

  return (
    <section aria-label="Write a post" className="flex items-center gap-2.5">
      <Avatar name={user?.name} src={user?.profilePicture} seed={user?.id} size={36} />
      <button
        type="button"
        onClick={() => setOpen({})}
        className="h-11 min-w-0 flex-1 truncate rounded-full border border-line bg-raised px-4 text-left text-sm text-text-muted transition hover:text-text-2"
      >
        Share a moment from a trip
      </button>
      <button
        type="button"
        aria-label="Post a photo"
        onClick={pickPhotos}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text"
      >
        <ImagePlus size={22} aria-hidden="true" />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = ""; // so the same file can be picked again
          if (files.length) setOpen({ files });
        }}
      />
      {open && (
        <PostForm
          start={start}
          files={open.files}
          startPanel={open.panel}
          title="New post"
          submitLabel="Post"
          busyLabel="Posting…"
          errorText="Couldn't post that. Try again."
          placeholder={placeholder}
          confirmDiscard
          onSubmit={async (values) => {
            await onCreate(values);
            close();
          }}
          onClose={close}
        />
      )}
    </section>
  );
}
