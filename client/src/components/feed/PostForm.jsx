import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, Check, ImagePlus, Luggage, MapPin, Palette, Plus, Timer, X } from "lucide-react";
import { useAuth } from "../../contexts/useAuth";
import { usePullBlock } from "../../utils/pullBlock";
import DestinationInput from "../DestinationInput";
import { Avatar, Button, ConfirmDialog, Dialog, LABEL_COLORS, ProgressBar, labelClasses } from "../ui";
import TripPreview from "./TripPreview";
import usePostDraft from "./usePostDraft";
import { getTripSummaries } from "../../services/tripService";
import { cloudinaryConfigured } from "../../utils/cloudinary";
import { MAX_CAPTION, MAX_LASTS, MAX_PHOTOS, MIN_LASTS, goneIn, lastsLabel } from "../../utils/posts";

const FIELD =
  "w-full h-11 rounded-field border border-line bg-bg px-4 text-[15px] text-text placeholder:text-text-muted " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

const COLOR_NAMES = { sky: "Blue", teal: "Green", violet: "Purple", coral: "Coral", amber: "Orange", lime: "Lime", blossom: "Pink" };

function PhotoStrip({ draft }) {
  return (
    <ul aria-label="Photos in this post" className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      {draft.photos.map((p, i) => (
        <li key={p.id} className={`relative h-[120px] w-24 shrink-0 overflow-hidden rounded-xl border bg-raised ${p.error ? "border-coral" : "border-line"}`}>
          {p.url ? (
            <img src={p.url} alt={`Photo ${i + 1}`} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          ) : (
            <span role={p.error ? "alert" : undefined} className="absolute inset-0 flex flex-col justify-end gap-1.5 p-2 text-[13px] leading-tight text-text-2">
              {p.error || (p.checking ? "Checking…" : `Uploading ${p.progress}%`)}
              {!p.error && !p.checking && <ProgressBar thin value={p.progress} label={`Uploading photo ${i + 1}`} />}
            </span>
          )}
          <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => draft.removePhoto(p.id)} className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1A1F33]/80 text-[#FFFFFF]">
              <X size={14} aria-hidden="true" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function PhotoLink({ draft }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  // Added on paste, Enter, Add, or leaving the box, so a link is never left
  // behind in the box when the post goes out
  const add = async (link) => {
    if (!link.trim() || checking) return;
    setChecking(true);
    setError("");
    const problem = await draft.addLink(link);
    setError(problem);
    if (!problem) setUrl("");
    setChecking(false);
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="url"
          value={url}
          readOnly={checking}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text").trim();
            if (url.trim() || !pasted) return; // editing what's there
            e.preventDefault();
            setUrl(pasted);
            add(pasted);
          }}
          onBlur={() => !error && add(url)}
          onChange={(e) => {
            setUrl(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(url);
            }
          }}
          aria-label="Image link"
          placeholder={cloudinaryConfigured ? "Or paste an image link" : "Paste an image link"}
          className={FIELD}
        />
        <Button variant="secondary" onClick={() => add(url)} disabled={!url.trim() || checking}>
          {checking ? "Checking…" : "Add"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-[13px] text-coral-soft light:text-coral-deep">
          {error}
        </p>
      )}
    </div>
  );
}

function TripPicker({ selectedId, onPick }) {
  const [trips, setTrips] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getTripSummaries()
      .then((list) => active && setTrips(list || []))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  if (failed) return <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">Couldn't load your trips. Close this and try again.</p>;
  if (!trips) return <p role="status" className="text-sm text-text-muted">Loading your trips…</p>;
  if (trips.length === 0) {
    return (
      <p className="text-sm text-text-2">
        You have no saved trips yet.{" "}
        <Button as={Link} to="/planner" variant="secondary" size="sm" className="ml-1">
          Plan one
        </Button>
      </p>
    );
  }
  return (
    <ul aria-label="Your trips" className="max-h-56 overflow-y-auto scrollbar-thin rounded-field border border-line bg-bg p-1.5">
      {trips.map((t) => (
        <li key={t._id}>
          <button
            type="button"
            aria-pressed={t._id === selectedId}
            onClick={() => onPick(t)}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left transition hover:bg-raised"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-text">{t.title}</span>
              <span className="block truncate text-[13px] text-text-muted">
                {t.destination}, {t.duration} {Number(t.duration) === 1 ? "day" : "days"}
              </span>
            </span>
            {t._id === selectedId && <Check size={18} aria-hidden="true" className="shrink-0 text-accent" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ColorPicker({ value, onPick }) {
  return (
    <div role="group" aria-label="Post colour" className="flex flex-wrap">
      {["", ...LABEL_COLORS].map((c) => {
        const on = value === c;
        return (
          <button
            key={c || "none"}
            type="button"
            aria-pressed={on}
            aria-label={c ? COLOR_NAMES[c] : "No colour"}
            title={c ? COLOR_NAMES[c] : "No colour"}
            onClick={() => onPick(c)}
            className="group/swatch grid h-11 w-11 place-items-center rounded-full"
          >
            <span
              className={`grid h-8 w-8 place-items-center rounded-full transition group-hover/swatch:scale-110 ${c ? labelClasses(c).solid : "border border-line bg-bg text-text-muted"} ${
                on ? "ring-2 ring-text ring-offset-2 ring-offset-surface" : ""
              }`}
            >
              {c ? on && <Check size={16} strokeWidth={3} aria-hidden="true" /> : <Ban size={16} aria-hidden="true" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const QUICK_LASTS = [
  { minutes: 60, label: "1 hour" },
  { minutes: 24 * 60, label: "24 hours" },
  { minutes: 7 * 24 * 60, label: "7 days" },
  { minutes: MAX_LASTS, label: "30 days" },
];
const SMALL_FIELD = "h-11 w-full rounded-xl border border-line bg-bg px-3 text-base text-text focus:border-accent focus:outline-none";

// How long a post that disappears lasts: a quick pick, or days and hours of
// your own, up to 30 days. The time runs from posting (or from saving an edit).
function LastsPicker({ value, onPick }) {
  const [days, setDays] = useState(() => (value ? String(Math.floor(value / 1440)) : ""));
  const [hours, setHours] = useState(() => (value ? String(Math.floor((value % 1440) / 60)) : ""));
  const [mins, setMins] = useState(() => (value ? String(value % 60) : ""));
  const minutes = (Number(days) || 0) * 1440 + (Number(hours) || 0) * 60 + (Number(mins) || 0);
  const whole = /^\d*$/.test(days) && /^\d*$/.test(hours) && /^\d*$/.test(mins);
  const problem = !whole
    ? "Whole days, hours and minutes only."
    : minutes > MAX_LASTS
      ? "30 days is the longest a post can last."
      : minutes > 0 && minutes < MIN_LASTS
        ? `${MIN_LASTS} minutes is the shortest.`
        : "";
  return (
    <div className="rounded-[18px] border border-line bg-bg/40 p-3">
      <p className="text-sm font-semibold text-text">Disappears after</p>
      <p className="text-[13px] text-text-muted">The post and its comments go for everyone, archived or not.</p>
      <div role="group" aria-label="Quick picks" className="mt-2.5 flex flex-wrap gap-2">
        {QUICK_LASTS.map((q) => (
          <button
            key={q.minutes}
            type="button"
            aria-pressed={value === q.minutes}
            onClick={() => {
              setDays(String(Math.floor(q.minutes / 1440)));
              setHours(String(Math.floor((q.minutes % 1440) / 60)));
              setMins(String(q.minutes % 60));
              onPick(q.minutes);
            }}
            className={`h-9 rounded-full border px-3.5 text-[13px] font-semibold transition ${
              value === q.minutes ? "border-accent bg-accent/[0.14] text-text" : "border-line text-text-2 hover:text-text"
            }`}
          >
            {q.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="w-[4.5rem] text-xs font-semibold text-text-2">
          Days
          <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.trim())} placeholder="0" className={`mt-1 ${SMALL_FIELD}`} />
        </label>
        <label className="w-[4.5rem] text-xs font-semibold text-text-2">
          Hours
          <input inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value.trim())} placeholder="0" className={`mt-1 ${SMALL_FIELD}`} />
        </label>
        <label className="w-[4.5rem] text-xs font-semibold text-text-2">
          Minutes
          <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.trim())} placeholder="0" className={`mt-1 ${SMALL_FIELD}`} />
        </label>
        <Button variant="secondary" disabled={Boolean(problem) || minutes < MIN_LASTS} onClick={() => onPick(minutes)} className="!h-11">
          Set
        </Button>
      </div>
      {problem && (
        <p role="alert" className="mt-1.5 text-[13px] text-coral-soft light:text-coral-deep">
          {problem}
        </p>
      )}
    </div>
  );
}

// Something attached to the post: tap it to change it, ✕ to take it off
function Attached({ icon, label, onEdit, onRemove, children }) {
  const Icon = icon;
  return (
    <span className="inline-flex h-9 max-w-full items-center rounded-full border border-line text-[13px] font-semibold text-text-2">
      <button type="button" onClick={onEdit} className="inline-flex h-full min-w-0 items-center gap-1.5 rounded-l-full pl-3 hover:text-text">
        <Icon size={14} aria-hidden="true" className="shrink-0" />
        <span className="truncate">{children}</span>
      </button>
      <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="grid h-full w-9 shrink-0 place-items-center rounded-r-full text-text-muted hover:text-text">
        <X size={14} aria-hidden="true" />
      </button>
    </span>
  );
}

const ADD = [
  { id: "photo", icon: ImagePlus, label: "Photo", hint: `Up to ${MAX_PHOTOS}, the first leads` },
  { id: "place", icon: MapPin, label: "Place", hint: "Where it was" },
  { id: "trip", icon: Luggage, label: "Trip", hint: "Attach one of your trips" },
  { id: "color", icon: Palette, label: "Colour", hint: "Tints a post with no photo" },
  { id: "lasts", icon: Timer, label: "Disappear", hint: "Gone after a time you pick, up to 30 days" },
];

// Writing a post, full screen on phones and a popup on larger screens: Cancel
// and Post at the top, the words, then what's attached (photos as thumbnails,
// the place, the trip and the colour as chips), and one Add menu at the
// bottom. Used for a new post (Composer) and for editing one (post = the post).
// onSubmit(values) saves and throws if that fails; the parent closes it.
// files: photos picked before it opened · startPanel: "photo" to begin there
export default function PostForm({ post, start, files, startPanel = null, title, submitLabel, busyLabel, errorText, placeholder, confirmDiscard = false, onSubmit, onClose }) {
  const { user } = useAuth();
  const draft = usePostDraft(post, start);
  const [panel, setPanel] = useState(startPanel); // "photo" | "place" | "trip" | "color" | "lasts"
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const textRef = useRef(null);
  const menuRef = useRef(null);
  const tookFiles = useRef(false);
  usePullBlock(!draft.empty, { body: "Your post isn't shared yet. If you reload, it will be lost." });

  // Photos picked from the feed's photo button, before this opened
  useEffect(() => {
    if (tookFiles.current || !files?.length) return;
    tookFiles.current = true;
    draft.addFiles(files);
  }, [files, draft]);

  // The words box grows with what you write
  useLayoutEffect(() => {
    const el = textRef.current;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight + 2, 72)}px`;
  }, [draft.caption]);

  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenu(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  const close = () => (confirmDiscard && !draft.empty ? setDiscarding(true) : onClose());
  const submit = async () => {
    if (!draft.ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(draft.values());
    } catch {
      setError(errorText);
      setBusy(false);
    }
  };

  const choose = (id) => {
    setMenu(false);
    if (id === "photo") {
      if (draft.room <= 0) return;
      setPanel("photo");
      if (cloudinaryConfigured) fileRef.current?.click();
      return;
    }
    setPanel((p) => (p === id && id !== "place" ? null : id));
  };
  const takesDrop = cloudinaryConfigured && draft.room > 0;
  const placeOpen = panel === "place";
  // The chip for a post that disappears: the time picked, or (editing) what's left
  const timeLeft =
    typeof draft.lasts === "number" ? `Lasts ${lastsLabel(draft.lasts)}` : draft.lasts === undefined ? goneIn(draft.expiresAt) : null;

  return (
    <Dialog
      label={title}
      onClose={close}
      showClose={false}
      className="max-w-xl h-[100dvh] !max-h-none sm:h-[min(680px,92dvh)] !rounded-none sm:!rounded-[24px] !border-0 sm:!border !overflow-hidden flex flex-col"
    >
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line-soft px-2">
        <button type="button" onClick={close} className="min-h-[44px] rounded-full px-3 text-[15px] text-text-2 hover:text-text">
          Cancel
        </button>
        <h2 className="flex-1 text-center font-display text-[17px] font-bold text-text">{title}</h2>
        <Button onClick={submit} disabled={!draft.ready || busy} className="!h-9 !px-4">
          {busy ? busyLabel : draft.uploading ? "Uploading…" : submitLabel}
        </Button>
      </header>

      <div
        onDragOver={(e) => {
          if (!takesDrop) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (!takesDrop) return;
          e.preventDefault();
          setDragging(false);
          draft.addFiles(e.dataTransfer.files);
        }}
        className={`min-h-0 flex-1 overflow-y-auto scrollbar-thin p-4 ${dragging ? "outline-dashed outline-2 -outline-offset-8 outline-accent" : ""}`}
      >
        <div className="flex gap-3">
          <Avatar name={user?.name} src={user?.profilePicture} seed={user?.id} size={36} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-text">{user?.username || user?.name}</p>
            <textarea
              ref={textRef}
              rows={3}
              value={draft.caption}
              maxLength={MAX_CAPTION}
              onChange={(e) => draft.set({ caption: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
              }}
              aria-label="Your story"
              placeholder={placeholder || "What happened on your trip?"}
              data-autofocus
              className="mt-1 block w-full resize-none border-0 bg-transparent p-0 text-base leading-[1.45] text-text placeholder:text-text-muted focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 space-y-3 sm:pl-12">
          {draft.photos.length > 0 && <PhotoStrip draft={draft} />}
          {panel === "photo" && draft.room > 0 && <PhotoLink draft={draft} />}

          {(draft.trip || draft.color || timeLeft || (draft.place && !placeOpen)) && (
            <div className="flex flex-wrap gap-2">
              {draft.place && !placeOpen && (
                <Attached icon={MapPin} label="place" onEdit={() => setPanel("place")} onRemove={() => draft.set({ place: "" })}>
                  {draft.place}
                </Attached>
              )}
              {draft.trip && (
                <Attached icon={Luggage} label="trip" onEdit={() => setPanel("trip")} onRemove={() => draft.set({ trip: null })}>
                  {draft.trip.title}
                </Attached>
              )}
              {draft.color && (
                <Attached icon={Palette} label="colour" onEdit={() => setPanel("color")} onRemove={() => draft.set({ color: "" })}>
                  <span className={`mr-1 inline-block h-2.5 w-2.5 rounded-full ${labelClasses(draft.color).dot}`} aria-hidden="true" />
                  {COLOR_NAMES[draft.color]}
                </Attached>
              )}
              {timeLeft && (
                <Attached icon={Timer} label="the timer (the post stays)" onEdit={() => setPanel("lasts")} onRemove={() => draft.set({ lasts: null })}>
                  {timeLeft}
                </Attached>
              )}
            </div>
          )}

          {placeOpen && (
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <DestinationInput
                  value={draft.place}
                  onChange={(place) => draft.set({ place })}
                  onSelect={() => setPanel(null)}
                  placeholder="Where was this?"
                  ariaLabel="Place"
                  className={FIELD}
                />
              </div>
              <Button variant="secondary" onClick={() => setPanel(null)}>
                Done
              </Button>
            </div>
          )}
          {panel === "trip" && (
            <TripPicker
              selectedId={draft.trip?._id}
              onPick={(trip) => {
                draft.set({ trip });
                setPanel(null);
              }}
            />
          )}
          {panel === "color" && <ColorPicker value={draft.color} onPick={(color) => draft.set({ color })} />}
          {panel === "lasts" && (
            <LastsPicker
              value={typeof draft.lasts === "number" ? draft.lasts : null}
              onPick={(lasts) => {
                draft.set({ lasts });
                setPanel(null);
              }}
            />
          )}

          {draft.trip && (
            <div>
              <TripPreview trip={draft.trip} link={false} />
              <p className="mt-1.5 text-[13px] text-text-muted">
                {draft.trip.shareId
                  ? "Anyone who sees this post can open the trip, read-only. Your notes stay private."
                  : "This turns on the trip's public link, so anyone who sees the post can open it, read-only. Your notes stay private."}
              </p>
            </div>
          )}
          {draft.color && draft.photos.length > 0 && (
            <p className="text-[13px] text-text-muted">The colour only shows on a post with no photo.</p>
          )}
          {error && (
            <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">
              {error}
            </p>
          )}
        </div>
      </div>

      <div ref={menuRef} className="relative shrink-0 border-t border-line-soft px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {menu && (
          <div
            role="group"
            aria-label="Add to your post"
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault(); // closes the menu, not the post
              setMenu(false);
            }}
            className="absolute inset-x-3 bottom-full mb-2 rounded-[20px] border border-line bg-raised p-1.5 shadow-float"
          >
            {ADD.map((a) => {
              const Icon = a.icon;
              const full = a.id === "photo" && draft.room <= 0;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={full}
                  onClick={() => choose(a.id)}
                  className="flex min-h-[56px] w-full items-center gap-3.5 rounded-xl px-3 text-left transition hover:bg-surface disabled:opacity-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-bg text-accent">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[15px] font-semibold text-text">{a.label}</span>
                    <span className="block text-xs text-text-muted">{full ? `That's ${MAX_PHOTOS}, the most a post can have` : a.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              draft.addFiles(e.target.files);
              e.target.value = ""; // so the same file can be picked again
            }}
          />
          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
            className="mr-1 inline-flex h-11 items-center gap-2 rounded-full border border-accent bg-accent/[0.12] pl-3 pr-4 text-sm font-bold text-text transition hover:bg-accent/[0.2]"
          >
            <Plus size={18} aria-hidden="true" />
            Add
          </button>
          {ADD.slice(0, 3).map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.id}
                type="button"
                aria-label={`Add a ${a.label.toLowerCase()}`}
                title={a.label}
                disabled={a.id === "photo" && draft.room <= 0}
                onClick={() => choose(a.id)}
                className="grid h-11 w-11 place-items-center rounded-full text-text-muted transition hover:bg-raised hover:text-text disabled:opacity-50"
              >
                <Icon size={19} aria-hidden="true" />
              </button>
            );
          })}
          <span className="ml-auto text-xs text-text-muted">
            {draft.caption.length} / {MAX_CAPTION}
          </span>
        </div>
      </div>

      {discarding && (
        <ConfirmDialog
          title="Throw this post away?"
          body="What you've written and added won't be kept."
          confirmLabel="Throw away"
          cancelLabel="Keep writing"
          onConfirm={onClose}
          onClose={() => setDiscarding(false)}
        />
      )}
    </Dialog>
  );
}
