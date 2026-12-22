import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePullBlock } from "../../utils/pullBlock";
import { Link } from "react-router-dom";
import { Ban, Camera, Check, MapPin, Palette, Route, X } from "lucide-react";
import DestinationInput from "../DestinationInput";
import { Button, LABEL_COLORS, labelClasses } from "../ui";
import TripPreview from "./TripPreview";
import { getTripSummaries } from "../../services/tripService";
import { cloudinaryConfigured } from "../../utils/cloudinary";
import { MAX_CAPTION, MAX_PHOTOS } from "../../utils/posts";

const FIELD =
  "w-full h-11 rounded-field border border-line bg-bg px-4 text-[15px] text-text placeholder:text-text-muted " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

// A small pill inside a full 44px touch target
function ToolButton({ icon, color, children, ...rest }) {
  const Icon = icon;
  return (
    <button type="button" className="group/tool min-h-[44px] inline-flex items-center disabled:opacity-50" {...rest}>
      {/* bg-surface keeps the pill readable on a coloured post */}
      <span className="inline-flex rounded-full bg-surface">
        <span
          className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-full text-[13px] font-semibold transition group-hover/tool:brightness-110 ${labelClasses(color).tint}`}
        >
          <Icon size={16} aria-hidden="true" />
          {children}
        </span>
      </span>
    </button>
  );
}

function PhotoStrip({ draft }) {
  return (
    <ul aria-label="Photos in this post" className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      {draft.photos.map((p, i) => (
        <li key={p.id} className={`relative w-24 h-24 shrink-0 rounded-xl overflow-hidden border bg-raised ${p.error ? "border-coral" : "border-line"}`}>
          {p.url ? (
            <img src={p.url} alt={`Photo ${i + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          ) : (
            <span role={p.error ? "alert" : undefined} className="absolute inset-0 flex items-end p-2 text-[13px] leading-tight text-text-2">
              {p.error || (p.checking ? "Checking…" : `Uploading ${p.progress}%`)}
            </span>
          )}
          <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => draft.removePhoto(p.id)} className="absolute right-0 top-0 w-11 h-11 flex items-start justify-end p-1">
            <span className="w-7 h-7 rounded-full bg-[#1A1F33]/80 text-[#FFFFFF] flex items-center justify-center">
              <X size={16} aria-hidden="true" />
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
        <Link to="/planner" className="font-semibold text-amber-soft light:text-amber-deep underline underline-offset-4">
          Plan one
        </Link>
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
            className="w-full min-h-[52px] flex items-center gap-3 rounded-xl px-3 py-1.5 text-left hover:bg-raised transition"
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

const COLOR_NAMES = { sky: "Blue", teal: "Green", violet: "Purple", coral: "Coral", amber: "Orange", lime: "Lime", blossom: "Pink" };

// The colour of the post's box. The form itself takes the colour as a preview.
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

// Everything you can put in a post: text, photos, a place, one of your trips
// and a colour. Used by the composer at the top of the feed and the edit dialog; each
// passes its own buttons as `actions`. `draft` comes from usePostDraft.
export default function PostFields({ draft, placeholder, onSubmit, avatar, actions, autoFocus = false }) {
  const [panel, setPanel] = useState(null); // "photo" | "trip" | "color"
  const [placeOpen, setPlaceOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const textRef = useRef(null);
  const showPlace = placeOpen || Boolean(draft.place);
  // A post being written isn't lost to pull to refresh
  usePullBlock(Boolean(draft.caption?.trim() || draft.photos.length || draft.place));

  // The text box grows with what you write, up to a point
  useLayoutEffect(() => {
    const el = textRef.current;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 220)}px`;
  }, [draft.caption]);

  const pickPhotos = () => {
    setPanel("photo");
    if (cloudinaryConfigured) fileRef.current?.click();
  };
  const takesDrop = cloudinaryConfigured && draft.room > 0;

  return (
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
      className={`space-y-3 rounded-field transition ${dragging ? "outline-dashed outline-2 outline-offset-8 outline-accent" : ""}`}
    >
      <div className="flex items-start gap-3">
        {avatar}
        <textarea
          ref={textRef}
          rows={1}
          value={draft.caption}
          maxLength={MAX_CAPTION}
          onChange={(e) => draft.set({ caption: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && draft.ready) onSubmit();
          }}
          aria-label="Your story"
          placeholder={placeholder}
          data-autofocus={autoFocus || undefined}
          className="min-w-0 flex-1 min-h-[44px] resize-none rounded-field border border-line bg-bg px-4 py-2.5 text-[15px] leading-[22px] text-text placeholder:text-text-muted scrollbar-thin focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </div>
      {draft.caption.length > MAX_CAPTION - 100 && (
        <p className="text-right text-[13px] text-text-muted">{MAX_CAPTION - draft.caption.length} characters left</p>
      )}

      {draft.photos.length > 0 && <PhotoStrip draft={draft} />}
      {panel === "photo" && draft.room > 0 && <PhotoLink draft={draft} />}

      {showPlace && (
        <div className="relative">
          <DestinationInput
            value={draft.place}
            onChange={(place) => draft.set({ place })}
            placeholder="Where was this?"
            ariaLabel="Place"
            className={`${FIELD} pr-12`}
          />
          <button
            type="button"
            aria-label="Remove place"
            onClick={() => {
              draft.set({ place: "" });
              setPlaceOpen(false);
            }}
            className="absolute right-0 top-0 w-11 h-11 inline-flex items-center justify-center text-text-muted hover:text-text"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {draft.trip && (
        <div>
          <div className="relative">
            <TripPreview trip={draft.trip} link={false} className="pr-11" />
            <button
              type="button"
              aria-label="Remove trip"
              onClick={() => draft.set({ trip: null })}
              className="absolute right-0 top-0 w-11 h-11 inline-flex items-center justify-center text-text-muted hover:text-text"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-[13px] text-text-muted">
            {draft.trip.shareId
              ? "Anyone who sees this post can open the trip, read-only. Your notes stay private."
              : "This turns on the trip's public link, so anyone who sees the post can open it, read-only. Your notes stay private."}
          </p>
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

      <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-2">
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
        <ToolButton icon={Camera} color="sky" onClick={pickPhotos} disabled={draft.room <= 0} title={`Up to ${MAX_PHOTOS} photos`}>
          Photo
        </ToolButton>
        <ToolButton icon={MapPin} color="coral" aria-expanded={showPlace} onClick={() => setPlaceOpen((v) => !v)}>
          Place
        </ToolButton>
        <ToolButton icon={Route} color="teal" aria-expanded={panel === "trip"} onClick={() => setPanel((p) => (p === "trip" ? null : "trip"))}>
          Trip
        </ToolButton>
        <ToolButton icon={Palette} color="violet" aria-label="Colour" title="Colour" aria-expanded={panel === "color"} onClick={() => setPanel((p) => (p === "color" ? null : "color"))}>
          <span className="hidden sm:inline">Colour</span>
        </ToolButton>
        <span className="ml-auto flex items-center gap-1">{actions}</span>
      </div>
    </div>
  );
}
