import { Children, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// A single row of tiles that scrolls sideways (Explore's trending picks).
// No visible scrollbar: translucent arrow buttons sit inside the row's ends and
// hide when there's nothing more to scroll that way. Touch and trackpad
// scrolling still work, and tabbing through the tiles scrolls them into view.

// Tile widths: ~2.3 visible on phones (the cut-off tile hints there's more),
// then 3, 4 and 5 across, allowing for the 12px gaps.
const ITEM =
  "shrink-0 snap-start w-[42%] sm:w-[calc((100%-24px)/3)] md:w-[calc((100%-36px)/4)] lg:w-[calc((100%-48px)/5)]";

// A solid pill in the text colour (light in Night, dark in Daybreak) so it reads
// against any photo, sitting on a fade into the page background.
const ARROW =
  "absolute top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full flex items-center justify-center " +
  "bg-text text-bg shadow-float hover:scale-105 transition";
const FADE = "pointer-events-none absolute inset-y-0 z-10 w-24 sm:w-32 from-bg via-bg/70 to-transparent";

const edgesOf = (el) => ({
  start: el.scrollLeft <= 4,
  end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
});

export default function DestinationRail({ label, children }) {
  const scroller = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const count = Children.count(children);

  // Re-check after the tiles render and whenever the row is resized
  useEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const check = () => setEdges(edgesOf(el));
    const frame = requestAnimationFrame(check);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [count]);

  // Each arrow click glides the row along by two tiles with an eased animation.
  // Snapping is paused while it runs so the browser doesn't fight it, then
  // restored so the row settles on a tile edge.
  const glide = useRef(null);
  const target = useRef(null);
  const scrollByTiles = (dir) => {
    const el = scroller.current;
    if (!el) return;
    const tile = el.firstElementChild;
    const TILES_PER_CLICK = 2;
    const step = (tile ? tile.getBoundingClientRect().width + 12 : el.clientWidth * 0.25) * TILES_PER_CLICK;
    const from = el.scrollLeft;
    const base = target.current ?? from; // mid-glide clicks continue from where the last one was heading
    const to = Math.max(0, Math.min(base + dir * step, el.scrollWidth - el.clientWidth));
    target.current = to;
    // The click is the user's own request to move, so always glide (a jump hides
    // where the tiles went). With "reduce motion" on (Windows sets it whenever its
    // animation effects are off) the glide is just shorter.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cancelAnimationFrame(glide.current);
    el.style.scrollSnapType = "none";
    const duration = reduced ? 600 : 800;
    const start = performance.now();
    // ease-in-out cubic: starts and stops gently, so the travel is visible
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      el.scrollLeft = from + (to - from) * ease(t);
      if (t < 1) glide.current = requestAnimationFrame(tick);
      else {
        el.style.scrollSnapType = "";
        target.current = null;
      }
    };
    glide.current = requestAnimationFrame(tick);
  };

  return (
    <div className="relative -mx-4 sm:mx-0">
      <div
        ref={scroller}
        onScroll={(e) => setEdges(edgesOf(e.currentTarget))}
        role="region"
        aria-label={label}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 scroll-px-4 sm:px-0 sm:scroll-px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (child) => (
          <div className={ITEM}>{child}</div>
        ))}
      </div>

      {!edges.start && <div aria-hidden="true" className={`${FADE} left-0 bg-gradient-to-r`} />}
      {!edges.end && <div aria-hidden="true" className={`${FADE} right-0 bg-gradient-to-l`} />}

      {!edges.start && (
        <button type="button" onClick={() => scrollByTiles(-1)} aria-label="Scroll left" className={`${ARROW} left-3`}>
          <ChevronLeft size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
      {!edges.end && (
        <button type="button" onClick={() => scrollByTiles(1)} aria-label="Scroll right" className={`${ARROW} right-3`}>
          <ChevronRight size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
