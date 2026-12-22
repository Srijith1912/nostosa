import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { photoShape } from "../../utils/posts";

const ARROW =
  "absolute top-1/2 -translate-y-1/2 w-11 h-11 hidden sm:inline-flex items-center justify-center text-[#1A1F33] " +
  "opacity-0 group-hover/photos:opacity-100 focus-visible:opacity-100 transition";
const ARROW_DISC = "w-9 h-9 rounded-full bg-[#F4EFE6]/90 shadow-float inline-flex items-center justify-center";

// A post's photos, one at a time: swipe (or scroll sideways) on touch, arrows
// on hover with a mouse, and dots to show where you are.
//
// onOpen(index): makes each photo a button (the feed card opens the post)
// frame:         the frame's own shape (width over height), in the open post. A
//                photo close to it fills the frame; one that isn't is shown
//                whole, over a blurred copy of itself
// start:         the photo to begin on
// dotsBelow:     the feed: the "1/3" pill sits top right and the dots are left
//                to the caller (PhotoDots under the photo), told by onIndex(i)
export default function PhotoCarousel({ photos, label, onOpen, frame = 0, start = 0, dotsBelow = false, onIndex, className = "", style }) {
  const track = useRef(null);
  const [index, setIndex] = useState(start);
  const [broken, setBroken] = useState([]);
  const [shapes, setShapes] = useState({}); // src -> width over height
  const shown = photos.filter((src) => !broken.includes(src));
  const many = shown.length > 1;
  const current = Math.min(index, shown.length - 1);

  // Begin on the photo that was clicked, without a visible slide
  useEffect(() => {
    if (start > 0) track.current.scrollLeft = start * track.current.clientWidth;
  }, [start]);

  if (shown.length === 0) return null;

  const go = (to) =>
    track.current?.scrollTo({ left: to * track.current.clientWidth, behavior: "smooth" });
  const onScroll = (e) => {
    const el = e.currentTarget;
    if (!el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(i);
    onIndex?.(i);
  };
  const drop = (src) => setBroken((b) => (b.includes(src) ? b : [...b, src]));

  // Filling the frame may trim up to a quarter of a photo, no more
  const fills = (src) => !shapes[src] || Math.max(shapes[src] / frame, frame / shapes[src]) < 1.34;

  const photo = (src, i) => {
    const alt = many ? `${label}, photo ${i + 1} of ${shown.length}` : label;
    return frame ? (
      <>
        <img src={src} alt="" referrerPolicy="no-referrer" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-150 blur-2xl brightness-50" />
        <img src={src} alt={alt} referrerPolicy="no-referrer" onError={() => drop(src)} onLoad={(e) => setShapes((all) => ({ ...all, [src]: photoShape(e.target) }))} className={`relative w-full h-full ${fills(src) ? "object-cover" : "object-contain"}`} />
      </>
    ) : (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => drop(src)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/photos:scale-[1.03]"
      />
    );
  };

  return (
    <div role="group" aria-label={many ? `${shown.length} photos` : undefined} style={style} className={`group/photos relative overflow-hidden bg-raised ${className}`}>
      <div
        ref={track}
        onScroll={onScroll}
        className="flex w-full h-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {shown.map((src, i) =>
          onOpen ? (
            <button
              key={src}
              type="button"
              onClick={() => onOpen(i)}
              tabIndex={i === current ? 0 : -1}
              className="relative block w-full h-full shrink-0 snap-center snap-always overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent"
            >
              {photo(src, i)}
            </button>
          ) : (
            <div key={src} className="relative w-full h-full shrink-0 snap-center snap-always overflow-hidden">
              {photo(src, i)}
            </div>
          ),
        )}
      </div>

      {many && (
        <>
          {current > 0 && (
            <button type="button" aria-label="Previous photo" onClick={() => go(current - 1)} className={`${ARROW} left-2`}>
              <span className={ARROW_DISC}>
                <ChevronLeft size={20} strokeWidth={2.5} aria-hidden="true" />
              </span>
            </button>
          )}
          {current < shown.length - 1 && (
            <button type="button" aria-label="Next photo" onClick={() => go(current + 1)} className={`${ARROW} right-2`}>
              <span className={ARROW_DISC}>
                <ChevronRight size={20} strokeWidth={2.5} aria-hidden="true" />
              </span>
            </button>
          )}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-3 rounded-full bg-[#1A1F33]/75 px-2.5 py-1 text-[13px] font-semibold text-[#FFFFFF] ${dotsBelow ? "right-3" : "left-3"}`}
          >
            {current + 1}/{shown.length}
          </span>
          {!dotsBelow && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-[#1A1F33]/55 px-2 py-1.5"
          >
            {shown.map((src, i) => (
              <span
                key={src}
                className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-[#F4A85C]" : "w-1.5 bg-[#FFFFFF]/70"}`}
              />
            ))}
          </span>
          )}
        </>
      )}
    </div>
  );
}

// The dots under a feed photo: where you are among a post's photos
export function PhotoDots({ count, current }) {
  if (count < 2) return null;
  return (
    <span aria-hidden="true" className="flex items-center justify-center gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-1.5 rounded-full transition-all ${i === current ? "w-1.5 bg-accent" : "w-1.5 bg-text-muted/40"}`} />
      ))}
    </span>
  );
}
