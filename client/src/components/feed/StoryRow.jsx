import { useCallback, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Avatar } from "../ui";
import { storyRow } from "../../services/storyService";
import { cloudinaryConfigured } from "../../utils/cloudinary";
import StoryComposer from "./StoryComposer";
import StoryViewer from "./StoryViewer";

// The Feed's row of stories: yours first (with ＋ to add one), then the
// people you follow who have one, those you haven't seen with an amber ring.
// Stories last 24 hours and only followers see them.

function Ring({ seen, children }) {
  return (
    <span className={`grid h-[68px] w-[68px] place-items-center rounded-full p-[3px] ${seen ? "bg-line" : "bg-gradient-to-tr from-amber via-coral to-violet"}`}>
      <span className="grid h-full w-full place-items-center rounded-full bg-bg p-[2px]">{children}</span>
    </span>
  );
}

export default function StoryRow({ user }) {
  const [row, setRow] = useState(null);
  const [open, setOpen] = useState(null); // index into row
  const [file, setFile] = useState(null);
  const pick = useRef(null);

  const load = useCallback(
    () =>
      storyRow()
        .then(setRow)
        .catch(() => setRow((r) => r || [])),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (!row) return <div className="h-[96px]" aria-hidden="true" />;
  const mine = row.find((r) => r.mine);
  const others = row.filter((r) => !r.mine);
  if (!others.length && !mine && !cloudinaryConfigured) return null;

  const first = (name = "") => name.split(" ")[0] || "Someone";
  return (
    <section aria-label="Stories" className="-mx-5 sm:mx-0">
      <ul className="flex gap-3 overflow-x-auto px-4 pb-1 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(mine || cloudinaryConfigured) && (
          <li className="relative shrink-0">
            <button
              type="button"
              onClick={() => (mine ? setOpen(row.indexOf(mine)) : pick.current?.click())}
              className="flex w-[72px] flex-col items-center gap-1"
              aria-label={mine ? "Your story" : "Add a story"}
            >
              <Ring seen>
                <Avatar name={user?.name} src={user?.profilePicture} seed={user?.id} size="md" />
              </Ring>
              <span className="w-full truncate text-center text-[12px] text-text-2">Your story</span>
            </button>
            {cloudinaryConfigured && (
              <button
                type="button"
                onClick={() => pick.current?.click()}
                aria-label="Add a story"
                title="Add a story"
                className="absolute right-0.5 top-[46px] grid h-6 w-6 place-items-center rounded-full bg-accent text-accent-on ring-2 ring-bg after:absolute after:-inset-2.5"
              >
                <Plus size={15} strokeWidth={3} aria-hidden="true" />
              </button>
            )}
            <input
              ref={pick}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                if (e.target.files?.[0]) setFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </li>
        )}
        {others.map((r) => (
          <li key={r.user.id} className="shrink-0">
            <button type="button" onClick={() => setOpen(row.indexOf(r))} className="flex w-[72px] flex-col items-center gap-1" aria-label={`${r.user.name}'s story${r.allSeen ? "" : ", new"}`}>
              <Ring seen={r.allSeen}>
                <Avatar name={r.user.name} src={r.user.profilePicture} seed={r.user.id} size="md" />
              </Ring>
              <span className={`w-full truncate text-center text-[12px] ${r.allSeen ? "text-text-muted" : "font-semibold text-text"}`}>{first(r.user.name)}</span>
            </button>
          </li>
        ))}
      </ul>

      {file && (
        <StoryComposer
          file={file}
          onClose={() => setFile(null)}
          onShared={() => {
            setFile(null);
            load();
          }}
        />
      )}
      {open !== null && row[open] && (
        <StoryViewer
          row={row}
          start={open}
          onClose={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </section>
  );
}
