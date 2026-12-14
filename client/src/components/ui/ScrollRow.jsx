import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// ScrollRow (docs/DESIGN_SYSTEM.md §4): a one-line row of chips or buttons that
// scrolls sideways with no visible scrollbar. When there's more to see, the end
// fades out and a round arrow button appears; each click glides the row along
// by most of its width (the same eased glide as Explore's trending row). Touch
// and trackpad scrolling still work, and tabbing to a chip scrolls it into view.
//
// fade: the gradient's start colour class, matching what the row sits on
//       (e.g. "from-surface" inside a card, "from-bg" on the page).

const ARROW =
  "absolute top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full flex items-center justify-center " +
  "bg-text text-bg shadow-float hover:scale-105 transition";

const edgesOf = (el) => ({
  start: el.scrollLeft <= 4,
  end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
});

export default function ScrollRow({ label, fade = "from-surface", className = "", innerClassName = "", children }) {
  const scroller = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  // Re-check when the row or its content changes size
  useEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const check = () => setEdges(edgesOf(el));
    const frame = requestAnimationFrame(check);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  const glide = useRef(null);
  const target = useRef(null);
  const scrollBy = (dir) => {
    const el = scroller.current;
    if (!el) return;
    const from = el.scrollLeft;
    const base = target.current ?? from; // a click mid-glide continues from where it was heading
    const to = Math.max(0, Math.min(base + dir * el.clientWidth * 0.7, el.scrollWidth - el.clientWidth));
    target.current = to;
    // Always glide: with "reduce motion" on (Windows sets it whenever its
    // animation effects are off) the glide is just shorter.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 400 : 600;
    const start = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    cancelAnimationFrame(glide.current);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      el.scrollLeft = from + (to - from) * ease(t);
      if (t < 1) glide.current = requestAnimationFrame(tick);
      else target.current = null;
    };
    glide.current = requestAnimationFrame(tick);
  };

  const fadeBase = `pointer-events-none absolute inset-y-0 z-10 w-16 ${fade} via-transparent to-transparent`;

  return (
    <div className={`relative ${className}`}>
      <div
        ref={scroller}
        onScroll={(e) => setEdges(edgesOf(e.currentTarget))}
        role="group"
        aria-label={label}
        className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className={`flex w-max gap-1.5 ${innerClassName}`}>{children}</div>
      </div>

      {!edges.start && <div aria-hidden="true" className={`${fadeBase} left-0 bg-gradient-to-r`} />}
      {!edges.end && <div aria-hidden="true" className={`${fadeBase} right-0 bg-gradient-to-l`} />}

      {!edges.start && (
        <button type="button" onClick={() => scrollBy(-1)} aria-label="Scroll left" className={`${ARROW} left-1`}>
          <ChevronLeft size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
      {!edges.end && (
        <button type="button" onClick={() => scrollBy(1)} aria-label="Scroll right" className={`${ARROW} right-1`}>
          <ChevronRight size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
