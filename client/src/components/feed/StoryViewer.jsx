import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Send, Trash2, X } from "lucide-react";
import { Avatar, ConfirmDialog, Dialog } from "../ui";
import { deleteStory, replyToStory, storyViewers, viewStory } from "../../services/storyService";
import { errorText } from "../../services/serverStatus";
import { shortPostTime } from "../../utils/posts";
import { loadedRef, markLoaded } from "../../utils/photoIn";

// Watching stories: full screen on phones. Each one shows for 5 seconds (it
// waits while you hold it, type a reply or look at who viewed it); tap the
// left side for the one before, the right for the next, and it moves on to
// the next person's. Yours show "Seen by N" (only you see who) and Delete;
// others' have a reply box, which sends to your chat with them.

const SHOW_MS = 5000;
const TICK = 100;

export default function StoryViewer({ row: start, start: startAt, onClose }) {
  const [row, setRow] = useState(start);
  const [at, setAt] = useState({ a: startAt, s: 0 });
  const [elapsed, setElapsed] = useState(0);
  const [held, setHeld] = useState(false);
  const [typing, setTyping] = useState(false);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState(null); // { text, chat? }
  const [viewers, setViewers] = useState(null); // null closed · "loading" · []
  const [deleting, setDeleting] = useState(false);
  const viewed = useRef(new Set());

  const author = row[at.a];
  const story = author?.stories[at.s];
  const key = story ? story.id : "";
  const [shownKey, setShownKey] = useState(key);
  if (key !== shownKey) {
    setShownKey(key);
    setElapsed(0);
    setNote(null);
    setReply("");
  }

  const next = () => {
    const { a, s } = at;
    if (s + 1 < row[a].stories.length) setAt({ a, s: s + 1 });
    else if (a + 1 < row.length) setAt({ a: a + 1, s: 0 });
    else onClose();
  };
  const prev = () => {
    const { a, s } = at;
    if (s > 0) setAt({ a, s: s - 1 });
    else if (a > 0) setAt({ a: a - 1, s: 0 });
    else setElapsed(0);
  };
  // The timer and the keys call the latest next/prev
  const moves = useRef({ next, prev });
  useEffect(() => {
    moves.current = { next, prev };
  });
  // A long hold pauses; letting go after one doesn't also move on
  const pressAt = useRef(0);
  const tapped = (go) => () => {
    if (Date.now() - pressAt.current > 400) return;
    go();
  };

  // Counted as seen (not for your own)
  useEffect(() => {
    if (!story || author.mine || viewed.current.has(story.id)) return;
    viewed.current.add(story.id);
    viewStory(story.id).catch(() => {});
  }, [story, author]);

  const paused = held || typing || reply.length > 0 || viewers !== null || deleting;
  const spent = useRef(0);
  useEffect(() => {
    spent.current = 0;
  }, [key]);
  useEffect(() => {
    if (paused || !key) return undefined;
    const t = setInterval(() => {
      spent.current += TICK;
      if (spent.current >= SHOW_MS) {
        spent.current = 0;
        moves.current.next();
      } else setElapsed(spent.current);
    }, TICK);
    return () => clearInterval(t);
  }, [paused, key]);

  // Arrow keys move; Escape is the dialog's
  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") moves.current.next();
      if (e.key === "ArrowLeft") moves.current.prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!story) return null;

  const send = async (e) => {
    e.preventDefault();
    const text = reply.trim();
    if (!text) return;
    try {
      const r = await replyToStory(story.id, text);
      setReply("");
      setNote({ text: `Sent to your chat with ${author.user.name.split(" ")[0]}.`, chat: r.chat });
      window.dispatchEvent(new Event("nostosa:groups"));
    } catch (err) {
      setNote({ text: errorText(err, "Couldn't send that. Try again.") });
    }
  };
  const openViewers = async () => {
    setViewers("loading");
    try {
      setViewers(await storyViewers(story.id));
    } catch {
      setViewers([]);
    }
  };
  const remove = async () => {
    try {
      await deleteStory(story.id);
    } catch {
      /* gone already */
    }
    setDeleting(false);
    const left = author.stories.filter((s) => s.id !== story.id);
    if (!left.length) return onClose();
    setRow((r) => r.map((x, i) => (i === at.a ? { ...x, stories: left } : x)));
    setAt(({ a, s }) => ({ a, s: Math.min(s, left.length - 1) }));
  };

  return (
    <Dialog
      label={`${author.mine ? "Your" : `${author.user.name}'s`} story`}
      onClose={onClose}
      showClose={false}
      className="max-w-md h-[100dvh] !max-h-none sm:h-[min(780px,94dvh)] !rounded-none sm:!rounded-[24px] !border-0 !overflow-hidden flex flex-col !bg-black"
    >
      <div className="relative min-h-0 flex-1 select-none" data-no-pull>
        <img key={story.id} src={story.photo} alt={story.caption || `A photo from ${author.user.name}`} className="photo-in absolute inset-0 h-full w-full object-contain" draggable={false} ref={loadedRef} onLoad={markLoaded} />

        {/* Tap zones: the left third goes back, the rest goes on; holding pauses */}
        <div
          className="absolute inset-0 flex"
          onPointerDown={() => {
            pressAt.current = Date.now();
            setHeld(true);
          }}
          onPointerUp={() => setHeld(false)}
          onPointerLeave={() => setHeld(false)}
          onPointerCancel={() => setHeld(false)}
        >
          <button type="button" aria-label="Previous story" onClick={tapped(prev)} className="h-full w-1/3 focus-visible:outline-none" />
          <button type="button" aria-label="Next story" onClick={tapped(next)} className="h-full flex-1 focus-visible:outline-none" />
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-3 pb-8 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <div className="flex gap-1" aria-hidden="true">
            {author.stories.map((s, i) => (
              <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <span className="block h-full bg-white" style={{ width: i < at.s ? "100%" : i === at.s ? `${Math.min(100, (elapsed / SHOW_MS) * 100)}%` : "0%" }} />
              </span>
            ))}
          </div>
          <div className="pointer-events-auto mt-3 flex items-center gap-2.5">
            <Link to={`/profile/${author.user.id}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar name={author.user.name} src={author.user.profilePicture} seed={author.user.id} size="xs" />
              <span className="truncate text-sm font-semibold !text-white">{author.mine ? "Your story" : author.user.name}</span>
              <span className="shrink-0 text-[13px] text-white/75">{shortPostTime(story.at)}</span>
            </Link>
            {author.mine && (
              <button type="button" aria-label="Delete this story" onClick={() => setDeleting(true)} className="grid h-11 w-11 place-items-center rounded-full text-white/90 hover:bg-white/15">
                <Trash2 size={19} aria-hidden="true" />
              </button>
            )}
            <button type="button" aria-label="Close" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/15">
              <X size={22} aria-hidden="true" />
            </button>
          </div>
        </div>

        {story.caption && (
          <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10 text-center text-[15px] leading-snug !text-white">{story.caption}</p>
        )}
      </div>

      <div className="shrink-0 bg-black px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
        {note && (
          <p role="status" className="mb-2 text-center text-[13px] text-white/85">
            {note.text}
            {note.chat && (
              <>
                {" "}
                <Link to={`/groups/${note.chat}`} onClick={onClose} className="font-semibold text-amber-soft hover:underline">
                  Open it
                </Link>
              </>
            )}
          </p>
        )}
        {author.mine ? (
          <button type="button" onClick={openViewers} className="mx-auto flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-white hover:bg-white/10">
            <Eye size={18} aria-hidden="true" />
            Seen by {story.viewCount || 0}
          </button>
        ) : (
          <form onSubmit={send} className="flex items-center gap-2">
            <label htmlFor="story-reply" className="sr-only">Reply to {author.user.name}</label>
            <input
              id="story-reply"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              maxLength={2000}
              placeholder={`Reply to ${author.user.name.split(" ")[0]}…`}
              className="h-11 min-w-0 flex-1 rounded-full border border-white/40 bg-transparent px-4 text-base text-white placeholder:text-white/60 focus:border-white focus:outline-none"
            />
            <button type="submit" aria-label="Send reply" disabled={!reply.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black disabled:opacity-40">
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
        )}
      </div>

      {viewers !== null && (
        <Dialog label="Seen by" onClose={() => setViewers(null)} className="max-w-sm p-5">
          <h2 className="font-display text-lg font-semibold text-text">Seen by</h2>
          <p className="text-[13px] text-text-muted">Only you see this.</p>
          {viewers === "loading" ? (
            <p role="status" className="mt-3 text-sm text-text-2">Loading…</p>
          ) : viewers.length ? (
            <ul className="mt-3 max-h-[50dvh] divide-y divide-line-soft overflow-y-auto">
              {viewers.map((v) => (
                <li key={v.user.id}>
                  <Link to={`/profile/${v.user.id}`} onClick={onClose} className="flex min-h-[52px] items-center gap-3">
                    <Avatar name={v.user.name} src={v.user.profilePicture} seed={v.user.id} size={32} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{v.user.name}</span>
                    <span className="text-xs text-text-muted">{shortPostTime(v.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-text-2">Nobody yet.</p>
          )}
        </Dialog>
      )}
      {deleting && (
        <ConfirmDialog title="Delete this story?" body="It goes for everyone straight away." confirmLabel="Delete" onConfirm={remove} onClose={() => setDeleting(false)} />
      )}
    </Dialog>
  );
}
