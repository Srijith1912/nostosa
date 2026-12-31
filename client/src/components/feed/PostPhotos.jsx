import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PinchZoom from "../PinchZoom";
import { loadedRef, markLoaded } from "../../utils/photoIn";

// Each photo keeps its own shape, within these (width over height), so a very
// tall or very wide one doesn't take over the feed
const NARROWEST = 0.6;
const WIDEST = 1.9;
const shapeOf = (img) =>
  img?.naturalWidth && img.naturalHeight
    ? Math.min(WIDEST, Math.max(NARROWEST, img.naturalWidth / img.naturalHeight))
    : 0;

const ARROW =
  "absolute top-1/2 -translate-y-1/2 z-10 w-11 h-11 hidden [@media(hover:hover)]:inline-flex items-center justify-center " +
  "text-[#1A1F33] opacity-0 group-hover/strip:opacity-100 focus-visible:opacity-100 transition";
const DISC = "w-9 h-9 rounded-full bg-[#F4EFE6]/90 shadow-float inline-flex items-center justify-center";

// A feed post's photos, at one height (240px on phones, 300px from sm up).
// One photo shows in its own shape. Several sit in a row that scrolls
// sideways: swipe on a phone, two fingers on a trackpad, shift and the wheel,
// or the arrows that show when a mouse is over it. Each photo opens the post
// (onOpen(index)). `bleed` lets the row run to the screen's right edge.
export default function PostPhotos({ photos, label, onOpen, bleed = false, galleryRef }) {
  const track = useRef(null);
  const [broken, setBroken] = useState([]);
  const [shapes, setShapes] = useState({}); // src -> width over height
  const [ends, setEnds] = useState({ start: true, end: true });
  const shown = photos.filter((src) => !broken.includes(src));
  const many = shown.length > 1;

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEnds({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    const el = track.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [measure, shown.length]);
  useEffect(measure, [measure, shapes]);

  if (shown.length === 0) return null;

  const drop = (src) => setBroken((b) => (b.includes(src) ? b : [...b, src]));
  // One photo's width, so the arrows move by about one photo
  const step = (dir) => {
    const el = track.current;
    if (!el) return;
    const first = el.firstElementChild;
    const by = first ? first.getBoundingClientRect().width + 6 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * by, behavior: "smooth" });
  };

  const photo = (src, i) => (
    <button
      key={src}
      type="button"
      onClick={() => onOpen(i)}
      style={{ aspectRatio: shapes[src] || (many ? 0.8 : 4 / 3) }}
      className={`relative h-full shrink-0 snap-start overflow-hidden rounded-[10px] bg-raised border border-line-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        many ? "max-w-[85%]" : "max-w-full"
      }`}
    >
      <img
        src={src}
        alt={many ? `${label}, photo ${i + 1} of ${shown.length}` : label}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => drop(src)}
        ref={loadedRef}
        onLoad={(e) => {
          markLoaded(e);
          const shape = shapeOf(e.currentTarget);
          if (shape) setShapes((all) => (all[src] === shape ? all : { ...all, [src]: shape }));
        }}
        className="photo-in absolute inset-0 w-full h-full object-cover"
      />
    </button>
  );

  if (!many) {
    return (
      <div ref={galleryRef} className="flex h-[240px] sm:h-[300px]">
        <PinchZoom className="contents">{photo(shown[0], 0)}</PinchZoom>
      </div>
    );
  }

  return (
    <div ref={galleryRef} role="group" aria-label={`${shown.length} photos`} className={`group/strip relative ${bleed ? "-mr-4 sm:mr-0" : ""}`}>
      <PinchZoom className="contents">
      <div
        ref={track}
        onScroll={measure}
        className={`flex gap-1.5 h-[240px] sm:h-[300px] overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          bleed ? "pr-4 sm:pr-0 scroll-pr-4 sm:scroll-pr-0" : ""
        }`}
      >
        {shown.map(photo)}
      </div>
      </PinchZoom>
      {!ends.start && (
        <button type="button" aria-label="Previous photos" onClick={() => step(-1)} className={`${ARROW} left-1`}>
          <span className={DISC}>
            <ChevronLeft size={20} strokeWidth={2.5} aria-hidden="true" />
          </span>
        </button>
      )}
      {!ends.end && (
        <button type="button" aria-label="More photos" onClick={() => step(1)} className={`${ARROW} right-1`}>
          <span className={DISC}>
            <ChevronRight size={20} strokeWidth={2.5} aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}
