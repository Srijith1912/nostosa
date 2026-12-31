import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, Ban, Check, Copy, Flag, ImagePlus, Images, Loader2, MapPinned, MoreHorizontal, Navigation, Plus, Reply, SendHorizontal, Trash2, X } from "lucide-react";
import SmartImage from "../SmartImage";
import { Avatar, Button, ConfirmDialog, Dialog, ProgressBar } from "../ui";
import ShareToChatDialog from "./ShareToChatDialog";
import MessageMenu from "./MessageMenu";
import PinchZoom from "../PinchZoom";
import DeleteVoteCard from "./DeleteVoteCard";
import ReportDialog from "../safety/ReportDialog";
import BlockDialog from "../safety/BlockDialog";
import { deleteMessage, listMessages, removePhoto, sendMessage } from "../../services/groupService";
import { addChatPhotoToAlbum } from "../../services/tripExtrasService";
import { errorText, isOffline } from "../../services/serverStatus";
import { cloudinaryConfigured, shrinkImage, uploadToCloudinary } from "../../utils/cloudinary";
import { usePullBlock } from "../../utils/pullBlock";
import { readDraft, saveDraft } from "../../utils/drafts";

// A group's chat. Everyone in the group sees the whole history. The free
// server can't push, so new messages are fetched every few seconds while the
// page is in view. Hold a message (or use its ⋯ with a mouse) for its menu:
// reply, copy, add a photo to a trip's album, remove a photo, delete it for
// yourself, or for everyone (your own; anyone's for a leader or co-leader).
// Adding to the album and removing a photo ask first.
// A vote to delete the group is pinned at the top. It fills the space it's
// given (the whole phone screen under the chat's header, or the laptop pane).
// The ＋ in the composer adds photos or shares a trip, a day or a stop.

const EVERY = 4000;
const MAX_PHOTOS = 4;
const SHARE_LABEL = { trip: "Trip", day: "Day", stop: "Stop" };

// Adds messages that aren't there yet, keeping the order they were sent in
function merge(list, more) {
  const seen = new Set(list.map((m) => String(m.id)));
  const added = more.filter((m) => !seen.has(String(m.id)));
  if (!added.length) return list;
  return [...list, ...added].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
}

const dayKey = (at) => new Date(at).toDateString();
function dayLabel(at) {
  const d = new Date(at);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}
const timeOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const first = (name = "") => name.split(" ")[0] || "Someone";
// Each person's name in their own colour (the same colour every time)
const NAME_COLORS = [
  "text-teal-soft light:text-teal-deep",
  "text-sky-soft light:text-sky-deep",
  "text-violet-soft light:text-violet-deep",
  "text-coral-soft light:text-coral-deep",
  "text-amber-soft light:text-amber-deep",
  "text-lime light:text-lime-deep",
];
const nameColor = (id = "") => NAME_COLORS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % NAME_COLORS.length];

function Photo({ url, many, name, inAlbum }) {
  const [failed, setFailed] = useState(false);
  const album = inAlbum && (
    <span className="pointer-events-none absolute bottom-1.5 left-1.5 flex h-6 items-center gap-1 rounded-full bg-[#0F1222]/80 px-2 text-[12px] font-semibold text-[#F4EFE6]">
      <Check size={13} strokeWidth={2.4} aria-hidden="true" />
      In the album
    </span>
  );
  if (failed) {
    return (
      <span data-photo={url} className="relative flex h-16 items-center justify-center rounded-xl bg-raised p-2 text-center text-[12px] text-text-muted">
        Photo can't load
      </span>
    );
  }
  return (
    <span data-photo={url} className="relative block">
      <span className="block overflow-hidden rounded-xl bg-raised">
        <img src={url} alt={`Photo from ${name || "someone"}`} loading="lazy" draggable={false} onError={() => setFailed(true)} className={`w-full object-cover ${many ? "aspect-square" : "max-h-72"}`} />
      </span>
      {album}
    </span>
  );
}

function ShareCard({ share }) {
  return (
    <Link
      to={`/trips/${share.trip}`}
      draggable={false}
      className="flex w-[260px] max-w-full items-center gap-3 rounded-2xl bg-raised p-2 pr-3 transition hover:bg-line-soft [-webkit-touch-callout:none]"
    >
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-raised">
        <SmartImage query={share.imageQuery} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      </span>
      <span className="min-w-0 flex-1 py-0.5">
        <span className="block text-[11px] font-bold tracking-[0.04em] text-amber-soft light:text-amber-deep">{SHARE_LABEL[share.kind].toUpperCase()}</span>
        <span className="text-sm font-semibold leading-snug text-text line-clamp-2 break-words">{share.title}</span>
        <span className="mt-0.5 text-[12px] leading-snug text-text-muted line-clamp-2 break-words">{share.subtitle}</span>
      </span>
    </Link>
  );
}

// One message. Its options open as a menu: hold it on a touch screen (a photo
// for that photo's own options), or use its ⋯, which shows on hover, or a
// right-click where there's a mouse.
const HOLD = 450;
const photoAt = (el) => el.closest?.("[data-photo]")?.dataset.photo || null;

// A message from someone you blocked folds into one line, with Show
function Message(props) {
  const [show, setShow] = useState(false);
  if (props.m.fromBlocked && !show) {
    return (
      <div className={`flex items-center gap-2 ${props.head ? "mt-3" : "mt-1"}`}>
        <span className="w-8 shrink-0" aria-hidden="true" />
        <p className="flex min-h-[36px] items-center gap-2 rounded-full border border-dashed border-line px-3 text-[13px] text-text-muted">
          <Ban size={14} aria-hidden="true" />
          A message from someone you blocked
          <button type="button" onClick={() => setShow(true)} className="-mr-1 min-h-[36px] rounded-full px-2 font-semibold text-text-2 hover:text-text">
            Show
          </button>
        </p>
      </div>
    );
  }
  return <ShownMessage {...props} />;
}

// direct: a two-person chat, where names over the bubbles aren't needed
// sharing: they're sharing their location in the group right now
function ShownMessage({ m, head, tail, selected, onMenu, direct = false, sharing = false }) {
  const press = useRef(null);
  const [pressing, setPressing] = useState(false);
  useEffect(() => () => clearTimeout(press.current?.timer), []);
  const hasBubble = m.deleted || m.text || m.replyTo;
  // Filled bubbles: yours in amber (a little deeper at night), everyone else's
  // on the raised surface. A run of messages from one person sits close
  // together; the corners between them are smaller. The time sits inside.
  const filled = m.mine && !m.deleted;
  const bubble = m.deleted ? "bg-raised/60" : filled ? "bg-[#D08840] light:bg-accent text-accent-on" : "bg-raised";
  const corners = m.mine
    ? `${head ? "" : "rounded-tr-lg"} ${tail ? "" : "rounded-br-lg"}`
    : `${head ? "" : "rounded-tl-lg"} ${tail ? "" : "rounded-bl-lg"}`;
  const time = timeOf(m.at);
  const ring = selected ? "ring-2 ring-text/50 ring-offset-2 ring-offset-bg" : "";
  const letGo = () => {
    clearTimeout(press.current?.timer);
    setPressing(false);
  };
  const hold = {
    onTouchStart: (e) => {
      if (e.touches.length !== 1) return letGo();
      const t = e.touches[0];
      const p = { x: t.clientX, y: t.clientY, photo: photoAt(e.target), fired: false };
      p.timer = setTimeout(() => {
        p.fired = true;
        setPressing(false);
        navigator.vibrate?.(8);
        onMenu({ x: p.x, y: p.y }, p.photo, true);
      }, HOLD);
      press.current = p;
      setPressing(true);
    },
    onTouchMove: (e) => {
      const p = press.current;
      const t = e.touches[0];
      if (p && !p.fired && t && Math.hypot(t.clientX - p.x, t.clientY - p.y) > 10) letGo();
    },
    onTouchEnd: (e) => {
      letGo();
      // A hold opens the menu; it doesn't also open the photo or the link
      if (press.current?.fired) e.preventDefault();
    },
    onTouchCancel: letGo,
    onContextMenu: (e) => {
      e.preventDefault();
      if (press.current?.fired) return;
      onMenu({ x: e.clientX, y: e.clientY }, photoAt(e.target), false);
    },
  };
  return (
    <div className={`group/msg flex items-end gap-2 ${m.mine ? "flex-row-reverse" : ""} ${head ? "mt-3" : "mt-[3px]"}`}>
      {!m.mine &&
        (tail ? (
          <span className="relative shrink-0">
            <Avatar name={m.user?.name} src={m.user?.profilePicture} seed={m.user?.id} size="xs" />
            {sharing && (
              <span className="absolute -bottom-0.5 -right-1 grid h-4 w-4 place-items-center rounded-full bg-sky text-white ring-2 ring-bg" title="Sharing their location">
                <Navigation size={9} strokeWidth={3} aria-hidden="true" />
                <span className="sr-only">Sharing their location</span>
              </span>
            )}
          </span>
        ) : (
          <span className="w-8 shrink-0" aria-hidden="true" />
        ))}
      <div
        {...hold}
        className={`flex min-w-0 max-w-[82%] sm:max-w-[min(75%,520px)] flex-col transition-transform duration-[400ms] ease-out [-webkit-touch-callout:none] [@media(pointer:coarse)]:select-none ${m.mine ? "items-end origin-right" : "items-start origin-left"} ${pressing ? "scale-[0.97]" : ""}`}
      >
        {head && !m.mine && !direct && (
          <p className={`mb-1 px-1.5 text-[13px] font-semibold ${m.user ? nameColor(m.user.id) : "text-text-2"}`}>
            {m.user ? <Link to={`/profile/${m.user.id}`} className="hover:underline">{m.user.name}</Link> : "Someone"}
          </p>
        )}
        {hasBubble && (
          <div className={`relative rounded-[22px] px-3.5 pb-2 pt-[7px] text-[16px] leading-[1.35] transition-shadow ${bubble} ${ring} ${corners}`}>
            {m.story && !m.deleted && (
              <span className={`mb-1.5 flex items-center gap-2 border-l-2 pl-2 text-[13px] ${filled ? "border-accent-on/40 text-accent-on/75" : "border-accent text-text-muted"}`}>
                <img src={m.story.photo} alt="" draggable={false} className="h-12 w-9 shrink-0 rounded-md object-cover" />
                <span className="min-w-0">
                  <span className={`block font-semibold ${filled ? "text-accent-on" : "text-text-2"}`}>{m.mine ? "Replied to their story" : "Replied to your story"}</span>
                  {m.story.caption && <span className="line-clamp-1">{m.story.caption}</span>}
                </span>
              </span>
            )}
            {m.replyTo && (
              <p className={`mb-1.5 border-l-2 pl-2 text-[13px] line-clamp-2 ${filled ? "border-accent-on/40 text-accent-on/75" : "border-accent text-text-muted"}`}>
                {m.replyTo.deleted ? (
                  "A deleted message"
                ) : (
                  <>
                    <span className={`font-semibold ${filled ? "text-accent-on" : "text-text-2"}`}>{first(m.replyTo.user?.name)}</span> {m.replyTo.text}
                  </>
                )}
              </p>
            )}
            {m.deleted ? (
              <p className="italic text-text-muted">
                {m.deletedBy === "admin" ? "Message removed" : m.deletedBy === "leader" ? "Message deleted by a leader" : "Message deleted"}
                <TimeRoom />
              </p>
            ) : (
              <p className={`whitespace-pre-wrap break-words ${filled ? "text-accent-on" : "text-text"}`}>
                {m.text}
                <TimeRoom />
              </p>
            )}
            <span className={`absolute bottom-1.5 right-3 text-[11px] leading-none ${filled ? "text-accent-on/70" : "text-text-muted"}`}>{time}</span>
          </div>
        )}
        {m.photos?.length > 0 && (
          <PinchZoom className={`mt-1 grid gap-1 rounded-xl ${m.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"} w-[260px] max-w-full transition-shadow ${hasBubble ? "" : ring}`}>
            {m.photos.map((url) => (
              <Photo key={url} url={url} many={m.photos.length > 1} name={m.user?.name} inAlbum={m.inAlbum?.includes(url)} />
            ))}
          </PinchZoom>
        )}
        {m.share && <div className="mt-1"><ShareCard share={m.share} /></div>}
        {!hasBubble && <span className="mt-0.5 px-1.5 text-[11px] text-text-muted">{time}</span>}
      </div>
      {/* The ⋯ (mouse only) is centred on the message and takes no height, so a
          run of short messages stays 3px apart */}
      <div className="relative w-9 shrink-0 self-stretch [@media(hover:none)]:w-0">
        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            onMenu({ x: r.left + r.width / 2, y: r.bottom - 6 }, null, false, e.detail === 0);
          }}
          aria-haspopup="menu"
          aria-expanded={selected}
          aria-label={`Options for ${m.mine ? "your" : `${first(m.user?.name)}'s`} message at ${timeOf(m.at)}`}
          className="absolute left-0 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-text-muted opacity-0 transition hover:bg-raised hover:text-text focus-visible:opacity-100 group-hover/msg:opacity-100 data-[on=true]:opacity-100 [@media(hover:none)]:sr-only"
          data-on={selected}
        >
          <MoreHorizontal size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

// Room at the end of a message's last line for the time, which sits in the
// bubble's corner (it goes on a line of its own when the line is full)
const TimeRoom = () => <span aria-hidden="true" className="inline-block w-[62px]" />;

function AddItem({ icon, label, hint, disabled = false, onClick }) {
  const Icon = icon;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2.5 text-left transition hover:bg-surface disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-bg text-accent">
        <Icon size={19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-sm font-semibold text-text">{label}</span>
        <span className="block text-xs text-text-muted">{hint}</span>
      </span>
    </button>
  );
}

export default function ChatPanel({ group, me, onChange }) {
  const direct = group.kind === "direct";
  const navigate = useNavigate();
  const [state, setState] = useState({ for: null, messages: [], more: false, error: "" });
  const [loadingOlder, setLoadingOlder] = useState(false);
  // What's typed and not sent is kept per group on this device (a draft)
  const [text, setTextNow] = useState(() => readDraft(group.id));
  const [textFor, setTextFor] = useState(group.id);
  if (textFor !== group.id) {
    setTextFor(group.id);
    setTextNow(readDraft(group.id));
  }
  const setText = (value) => {
    setTextNow(value);
    saveDraft(group.id, value);
  };
  const [photos, setPhotos] = useState([]); // [{ key, url?, busy? }]
  const [replyTo, setReplyTo] = useState(null);
  const [share, setShare] = useState(null);
  const [picking, setPicking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(null); // { m, photo, at, touch, when }: a message's options
  const [asking, setAsking] = useState(null); // { m, who: "me" | "everyone" } behind "Delete?"
  const [askPhoto, setAskPhoto] = useState(null); // { m, url } behind "Remove this photo?"
  const [albumFor, setAlbumFor] = useState(null); // { m, urls, trip? }: trip set = "Add to the album?", else which trip
  const [note, setNote] = useState(""); // a short "done" line above the composer
  const [safety, setSafety] = useState(null); // { kind: "report" | "block", m }
  const [canModerate, setCanModerate] = useState(false);
  // Who's sharing their location in the group (a pin by their picture)
  const [sharing, setSharing] = useState([]);
  const [newBelow, setNewBelow] = useState(0);
  const [adding, setAdding] = useState(false); // the ＋ menu
  const addMenu = useRef(null);
  const list = useRef(null);
  const input = useRef(null);
  const fileInput = useRef(null);
  const last = useRef(null); // the newest message's id, for the checks
  const inner = useRef(null);
  const stick = useRef(true); // at the bottom: stay there as photos and cards load
  const touched = useRef(0); // when the person last scrolled the list themselves
  const ready = useRef(false);
  // The words are kept as a draft; photos and a shared trip aren't
  usePullBlock(Boolean(photos.length || share), { body: "The photos or the trip you're adding to this message will be lost." });
  // A kept draft of several lines opens at its height
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = box.value ? `${Math.min(box.scrollHeight, 140)}px` : "";
  }, [textFor]);

  const nearBottom = () => {
    const box = list.current;
    return !box || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  };
  const toBottom = () =>
    requestAnimationFrame(() => {
      const box = list.current;
      if (box) box.scrollTop = box.scrollHeight;
      stick.current = true;
      setNewBelow(0);
    });

  // Pictures and cards load after the words, and the list changes height when
  // the keyboard opens: keep the newest message in view meanwhile. Only the
  // person scrolling (touch, wheel, keys) lets go of the bottom; a scroll the
  // page makes by itself as things load doesn't.
  useEffect(() => {
    const box = list.current;
    if (!inner.current || !box || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(() => {
      if (stick.current) box.scrollTop = box.scrollHeight;
    });
    watch.observe(inner.current);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  const byHand = () => {
    touched.current = Date.now();
  };
  const onScroll = () => {
    if (Date.now() - touched.current > 1200) return;
    touched.current = Date.now(); // a fling keeps going after the finger lifts
    stick.current = nearBottom();
    if (stick.current) setNewBelow(0);
  };

  // The latest messages
  useEffect(() => {
    let live = true;
    ready.current = false;
    listMessages(group.id)
      .then((d) => {
        if (!live) return;
        setState({ for: group.id, messages: d.messages, more: d.more, error: "" });
        setCanModerate(Boolean(d.canModerate));
        setSharing(d.sharing || []);
        ready.current = true;
        stick.current = true;
        toBottom();
        // Once more after the first pictures have had a moment to load
        setTimeout(() => stick.current && toBottom(), 400);
        window.dispatchEvent(new Event("nostosa:bell"));
        window.dispatchEvent(new Event("nostosa:groups")); // read now: the list's count goes
      })
      .catch((err) => live && setState({ for: group.id, messages: [], more: false, error: errorText(err, "Couldn't load the chat.") }));
    return () => {
      live = false;
    };
  }, [group.id]);

  useEffect(() => {
    last.current = state.messages.at(-1)?.id || null;
  }, [state.messages]);

  useEffect(() => {
    if (!adding) return undefined;
    const onDown = (e) => {
      if (!addMenu.current?.contains(e.target)) setAdding(false);
    };
    const onKey = (e) => e.key === "Escape" && setAdding(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [adding]);

  // New messages every few seconds while the page is in view
  useEffect(() => {
    let live = true;
    const check = () => {
      if (!ready.current || document.visibilityState === "hidden" || isOffline()) return;
      listMessages(group.id, last.current ? { after: last.current } : {})
        .then((d) => {
          if (live && d.sharing) setSharing((was) => (was.join() === d.sharing.join() ? was : d.sharing));
          if (!live || !d.messages.length) return;
          const stay = stick.current;
          setState((s) => ({ ...s, messages: merge(s.messages, d.messages) }));
          if (stay) toBottom();
          else setNewBelow((n) => n + d.messages.filter((m) => !m.mine).length);
          window.dispatchEvent(new Event("nostosa:groups"));
        })
        .catch(() => {});
    };
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [group.id]);

  const loadOlder = async () => {
    const box = list.current;
    const before = box?.scrollHeight || 0;
    setLoadingOlder(true);
    try {
      const d = await listMessages(group.id, { before: state.messages[0].id });
      setState((s) => ({ ...s, messages: merge(d.messages, s.messages), more: d.more }));
      requestAnimationFrame(() => {
        if (box) box.scrollTop += box.scrollHeight - before;
      });
    } catch (err) {
      setError(errorText(err, "Couldn't load earlier messages."));
    } finally {
      setLoadingOlder(false);
    }
  };

  const addPhotos = async (files) => {
    const room = MAX_PHOTOS - photos.length;
    const picked = [...files].slice(0, room);
    if (files.length > room) setError(`Up to ${MAX_PHOTOS} photos in one message.`);
    for (const file of picked) {
      const key = `${file.name}-${Math.random()}`;
      setPhotos((p) => [...p, { key, busy: true, progress: 0 }]);
      try {
        const onProgress = (n) => setPhotos((p) => p.map((x) => (x.key === key && x.busy ? { ...x, progress: n } : x)));
        const url = await uploadToCloudinary(await shrinkImage(file), { onProgress });
        setPhotos((p) => p.map((x) => (x.key === key ? { key, url } : x)));
      } catch (err) {
        setPhotos((p) => p.filter((x) => x.key !== key));
        setError(err.message || "Couldn't upload that photo.");
      }
    }
  };

  const uploading = photos.some((p) => p.busy);
  const canSend = !sending && !uploading && Boolean(text.trim() || photos.length || share);

  // A ref too, so two taps in the same moment (before the state catches up) send once
  const sendingNow = useRef(false);
  const send = async () => {
    if (!canSend || sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setError("");
    try {
      const body = { text: text.trim(), photos: photos.map((p) => p.url) };
      if (replyTo) body.replyTo = replyTo.id;
      if (share) body.share = { kind: share.kind, trip: share.trip, day: share.day, stop: share.stop };
      const m = await sendMessage(group.id, body);
      setState((s) => ({ ...s, messages: merge(s.messages, [m]) }));
      setText("");
      setPhotos([]);
      setReplyTo(null);
      setShare(null);
      if (input.current) input.current.style.height = "";
      toBottom();
      window.dispatchEvent(new Event("nostosa:groups"));
      // Answering a message request accepts it
      if (group.request === "incoming") onChange?.({ group: { ...group, request: null } });
    } catch (err) {
      setError(errorText(err, "Couldn't send that. Try again."));
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  };

  const remove = async ({ m, who }) => {
    try {
      const res = await deleteMessage(group.id, m.id, who);
      setState((s) => ({
        ...s,
        messages: res.hidden ? s.messages.filter((x) => x.id !== m.id) : s.messages.map((x) => (x.id === m.id ? res.message : x)),
      }));
    } catch (err) {
      setError(errorText(err, "Couldn't delete it."));
    }
  };

  const dropPhoto = async (m, url) => {
    try {
      const updated = await removePhoto(group.id, m.id, url);
      setState((s) => ({ ...s, messages: s.messages.map((x) => (x.id === m.id ? updated : x)) }));
      setNote("Photo removed.");
    } catch (err) {
      setError(errorText(err, "Couldn't remove the photo."));
    }
  };

  // A chat photo into one of the group's trip albums (it stays credited to its sender)
  const trips = group.trips || [];
  const toAlbum = async (m, urls, tripId) => {
    setAlbumFor(null);
    setError("");
    setNote("");
    const done = [];
    let said = "";
    try {
      for (const url of urls) {
        const d = await addChatPhotoToAlbum(tripId, m.id, url);
        done.push(url);
        said = d.message || "";
      }
    } catch (err) {
      setError(errorText(err, "Couldn't add it to the album."));
    }
    if (!done.length) return;
    setState((s) => ({
      ...s,
      messages: s.messages.map((x) => (x.id === m.id ? { ...x, inAlbum: [...new Set([...(x.inAlbum || []), ...done])] } : x)),
    }));
    const title = trips.find((t) => String(t.id) === String(tripId))?.title || "the trip";
    setNote(done.length === 1 && said ? said : `Added ${done.length === 1 ? "it" : `${done.length} photos`} to ${title}'s album.`);
  };
  // Always asks first: "Add it?" for one trip, "Which trip's album?" for several
  const askAlbum = (m, urls) => setAlbumFor({ m, urls, trip: trips.length === 1 ? trips[0] : null });

  const reply = (m) => {
    setReplyTo(m);
    input.current?.focus();
  };

  // The "done" line goes after a few seconds
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(id);
  }, [note]);

  // A hold can also fire the browser's own long-press: one menu, not two
  const openMenu = (m, at, photo, touch, keyboard = false) => {
    if (menu && menu.m.id === m.id && Date.now() - menu.when < 800) return;
    setMenu({ m, at, touch, keyboard, when: Date.now(), photo: photo || (m.photos?.length === 1 ? m.photos[0] : null) });
  };
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const menuFor = ({ m, photo }) => {
    const forEveryone = !m.deleted && (m.mine || canModerate);
    const notIn = m.deleted || !trips.length ? [] : (m.photos || []).filter((u) => !m.inAlbum?.includes(u));
    const items = [];
    if (!m.deleted) items.push({ icon: Reply, label: "Reply", onClick: () => reply(m) });
    if (!m.deleted && m.text && navigator.clipboard) {
      items.push({
        icon: Copy,
        label: "Copy text",
        onClick: () => navigator.clipboard.writeText(m.text).then(() => setNote("Copied."), () => setError("Couldn't copy it.")),
      });
    }
    if (photo) {
      if (notIn.includes(photo)) items.push({ icon: Images, label: "Add to album", onClick: () => askAlbum(m, [photo]) });
      if (forEveryone) items.push({ icon: X, label: "Remove photo", danger: true, onClick: () => setAskPhoto({ m, url: photo }) });
    } else if (notIn.length) {
      items.push({ icon: Images, label: `Add ${notIn.length} photos to album`, onClick: () => askAlbum(m, notIn) });
    }
    items.push({ icon: Trash2, label: "Delete for me", gap: items.length > 0, onClick: () => setAsking({ m, who: "me" }) });
    if (forEveryone) items.push({ icon: Trash2, label: "Delete for everyone", danger: true, onClick: () => setAsking({ m, who: "everyone" }) });
    if (!m.mine && !m.deleted && m.user) {
      items.push({ icon: Flag, label: "Report message", gap: true, danger: true, onClick: () => setSafety({ kind: "report", m }) });
      if (!m.fromBlocked) items.push({ icon: Ban, label: `Block ${first(m.user.name)}`, danger: true, onClick: () => setSafety({ kind: "block", m }) });
    }
    const note = !photo && m.photos?.length > 1 && (forEveryone || notIn.length) ? `For just one photo, ${coarse ? "hold" : "right-click"} it.` : "";
    return { items, note };
  };

  const loading = state.for !== group.id && !state.error;
  const messages = state.messages;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {group.deleteVote && <DeleteVoteCard key={`${group.deleteVote.startedAt}:${group.deleteVote.yes >= group.deleteVote.needed}`} group={group} me={me} onChange={onChange} pinned />}
      <div
        ref={list}
        onScroll={onScroll}
        onTouchStart={byHand}
        onTouchMove={byHand}
        onWheel={byHand}
        onKeyDown={byHand}
        onPointerDown={byHand}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 [overflow-anchor:none] sm:px-5"
        aria-live="polite"
        aria-relevant="additions"
      >
        {loading && (
          <p role="status" className="flex h-full items-center justify-center gap-2 text-sm text-text-muted">
            <Loader2 size={18} aria-hidden="true" className="animate-spin" /> Loading the chat…
          </p>
        )}
        {state.error && <p role="alert" className="p-4 text-center text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
        {!loading && !state.error && messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-semibold">No messages yet</p>
            <p className="mt-1 max-w-[260px] text-sm text-text-2">{direct ? "Say hello." : "Say hello, or share one of the group's trips, a day or a stop."}</p>
          </div>
        )}
        <div ref={inner}>
        {state.more && (
          <div className="mb-2 flex justify-center">
            <Button variant="secondary" className="!h-9 !text-[13px]" disabled={loadingOlder} onClick={loadOlder}>
              {loadingOlder ? "Loading…" : "Earlier messages"}
            </Button>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayKey(prev.at) !== dayKey(m.at);
          const next = messages[i + 1];
          const together = (a, b) => a && b && dayKey(a.at) === dayKey(b.at) && String(a.user?.id) === String(b.user?.id) && new Date(b.at) - new Date(a.at) <= 5 * 60000;
          const head = !together(prev, m);
          const tail = !together(m, next);
          return (
            <div key={m.id}>
              {newDay && (
                <p className="my-3 text-center text-[12px] font-semibold text-text-muted">{dayLabel(m.at)}</p>
              )}
              <Message
                m={m}
                head={head}
                tail={tail}
                direct={direct}
                sharing={sharing.includes(String(m.user?.id))}
                selected={menu?.m.id === m.id}
                onMenu={(at, photo, touch, keyboard) => openMenu(m, at, photo, touch, keyboard)}
              />
            </div>
          );
        })}
        </div>
      </div>
      {newBelow > 0 && (
        <div className="relative">
          <Button variant="light" icon={ArrowDown} className="absolute -top-14 left-1/2 -translate-x-1/2 !h-10 shadow-float" onClick={toBottom}>
            {newBelow} new
          </Button>
        </div>
      )}

      <div className="chat-composer shrink-0 border-t border-line-soft bg-bg px-2 pt-2 sm:px-3">
        {error && <p role="alert" className="mb-2 px-1 text-[13px] text-coral-soft light:text-coral-deep">{error}</p>}
        <p role="status" className="mb-2 px-1 text-[13px] font-semibold text-teal-soft light:text-teal-deep empty:hidden">{note}</p>
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-raised px-3 py-1.5">
            <p className="min-w-0 flex-1 truncate border-l-2 border-accent pl-2 text-[13px] text-text-2">
              Replying to <b>{replyTo.mine ? "yourself" : first(replyTo.user?.name)}</b>: {replyTo.text || (replyTo.photos?.length ? "a photo" : replyTo.share?.title || "")}
            </p>
            <button type="button" aria-label="Don't reply" onClick={() => setReplyTo(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        {share && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-raised px-3 py-1.5">
            <MapPinned size={16} aria-hidden="true" className="shrink-0 text-amber-soft light:text-amber-deep" />
            <p className="min-w-0 flex-1 truncate text-[13px] text-text-2">
              Sharing {SHARE_LABEL[share.kind].toLowerCase()}: <b>{share.label}</b>
            </p>
            <button type="button" aria-label="Don't share it" onClick={() => setShare(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        {photos.length > 0 && (
          <ul className="mb-2 flex gap-2">
            {photos.map((p) => (
              <li key={p.key} className="relative h-16 w-16 overflow-hidden rounded-xl bg-raised">
                {p.busy ? (
                  <span className="flex h-full w-full flex-col justify-end gap-1 p-1.5 text-text-2">
                    <span className="text-center text-[12px] font-semibold tabular-nums">{p.progress || 0}%</span>
                    <ProgressBar thin value={p.progress || 0} label="Uploading a photo" />
                  </span>
                ) : (
                  <>
                    <img src={p.url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      aria-label="Remove this photo"
                      onClick={() => setPhotos((list) => list.filter((x) => x.key !== p.key))}
                      className="absolute right-0.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#1A1F33]/80 text-[#FFFFFF]"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-1.5">
          {cloudinaryConfigured && (
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          )}
          <div ref={addMenu} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={adding}
              aria-label="Add a photo, or share a trip, a day or a stop"
              title="Add"
              onClick={() => setAdding((v) => !v)}
              className={`grid h-11 w-11 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text ${adding ? "bg-raised text-text" : ""}`}
            >
              <Plus size={24} aria-hidden="true" className={`transition-transform ${adding ? "rotate-45" : ""}`} />
            </button>
            {adding && (
              <div role="group" aria-label="Add to your message" className="absolute bottom-full left-0 z-20 mb-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-[18px] border border-line bg-raised p-1.5 shadow-float">
                {cloudinaryConfigured && (
                  <AddItem
                    icon={ImagePlus}
                    label="Photos"
                    hint={photos.length >= MAX_PHOTOS ? `${MAX_PHOTOS} is the most in one message` : `Up to ${MAX_PHOTOS} in one message`}
                    disabled={photos.length >= MAX_PHOTOS}
                    onClick={() => {
                      setAdding(false);
                      fileInput.current?.click();
                    }}
                  />
                )}
                {!direct && (
                  <>
                    <AddItem
                      icon={MapPinned}
                      label="Share a trip, a day or a stop"
                      hint="From the group's trips"
                      onClick={() => {
                        setAdding(false);
                        setPicking(true);
                      }}
                    />
                    <AddItem
                      icon={Navigation}
                      label="Share my location"
                      hint="With this group, in Group info"
                      onClick={() => {
                        setAdding(false);
                        navigate(`/groups/${group.id}?view=info#location`);
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </div>
          <label htmlFor={`chat-${group.id}`} className="sr-only">Message</label>
          <textarea
            id={`chat-${group.id}`}
            ref={input}
            rows={1}
            maxLength={2000}
            value={text}
            placeholder="Message"
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
                e.preventDefault();
                send();
              }
            }}
            className="min-h-[44px] min-w-0 flex-1 resize-none rounded-[22px] border border-line bg-raised px-4 py-[11px] text-[15px] leading-snug text-text placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          <Button iconOnly icon={sending ? Loader2 : SendHorizontal} aria-label="Send" disabled={!canSend} onClick={send} />
        </div>
      </div>

      {picking && (
        <ShareToChatDialog
          trips={group.trips || []}
          onPick={(s) => {
            setShare(s);
            input.current?.focus();
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {safety?.kind === "report" && (
        <ReportDialog
          target={{ kind: "message", id: safety.m.id, parent: group.id }}
          who={first(safety.m.user?.name)}
          onSent={() => setNote("Thanks for telling us. We'll look at it.")}
          onClose={() => setSafety(null)}
        />
      )}
      {safety?.kind === "block" && (
        <BlockDialog
          person={{ id: safety.m.user.id, name: safety.m.user.name, username: safety.m.user.username }}
          onBlocked={() => {
            const who = safety.m.user.id;
            setState((s) => ({ ...s, messages: s.messages.map((x) => (x.user?.id === who && !x.deleted ? { ...x, fromBlocked: true } : x)) }));
            setNote(`You blocked ${first(safety.m.user.name)}. Their messages fold away.`);
          }}
          onClose={() => setSafety(null)}
        />
      )}
      {menu && (
        <MessageMenu
          key={`${menu.m.id}:${menu.when}`}
          at={menu.at}
          touch={menu.touch}
          keyboard={menu.keyboard}
          label={`Options for ${menu.m.mine ? "your" : `${first(menu.m.user?.name)}'s`} message`}
          {...menuFor(menu)}
          onClose={() => setMenu(null)}
        />
      )}
      {albumFor?.trip && (
        <ConfirmDialog
          tone="plain"
          title={albumFor.urls.length === 1 ? "Add this photo to the album?" : `Add ${albumFor.urls.length} photos to the album?`}
          body={`${albumFor.urls.length === 1 ? "It goes" : "They go"} in ${albumFor.trip.title}'s album, on the day ${albumFor.urls.length === 1 ? "it was" : "they were"} sent, credited to ${albumFor.m.mine ? "you" : first(albumFor.m.user?.name)}.`}
          confirmLabel="Add to album"
          cancelLabel="Cancel"
          onConfirm={() => toAlbum(albumFor.m, albumFor.urls, albumFor.trip.id)}
          onClose={() => setAlbumFor(null)}
        />
      )}
      {albumFor && !albumFor.trip && (
        <Dialog label="Which trip's album?" onClose={() => setAlbumFor(null)} className="max-w-sm p-5">
          <h2 className="font-display text-xl font-semibold text-text">Which trip's album?</h2>
          <p className="mt-1 text-sm text-text-2">
            {albumFor.urls.length === 1 ? "The photo stays" : `The ${albumFor.urls.length} photos stay`} credited to {albumFor.m.mine ? "you" : first(albumFor.m.user?.name)}.
          </p>
          <ul className="mt-4 space-y-1">
            {trips.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => toAlbum(albumFor.m, albumFor.urls, t.id)}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-raised"
                >
                  <Images size={18} aria-hidden="true" className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-text">{t.title}</span>
                    <span className="block truncate text-[12px] text-text-muted">{t.destination}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-end">
            <Button variant="secondary" onClick={() => setAlbumFor(null)}>Cancel</Button>
          </div>
        </Dialog>
      )}
      {askPhoto && (
        <ConfirmDialog
          title="Remove this photo?"
          body={
            askPhoto.m.photos.length === 1 && !askPhoto.m.text && !askPhoto.m.share
              ? "It's the only thing in the message, so the message will show as deleted for everyone."
              : "It's taken out of the message for everyone. The rest of the message stays."
          }
          confirmLabel="Remove"
          onConfirm={() => dropPhoto(askPhoto.m, askPhoto.url)}
          onClose={() => setAskPhoto(null)}
        />
      )}
      {asking && (
        <ConfirmDialog
          title={asking.who === "me" ? "Delete it for you?" : "Delete it for everyone?"}
          body={
            asking.who === "me"
              ? "It goes from your chat only. Everyone else still sees it."
              : asking.m.mine
                ? "It's taken out of the chat for everyone. They'll see \"Message deleted\"."
                : "It's taken out of the chat for everyone. They'll see \"Message deleted by a leader\"."
          }
          confirmLabel="Delete"
          onConfirm={() => remove(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
