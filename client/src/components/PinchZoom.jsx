import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Pinch a photo to look closer, the way Instagram does it: the page itself
// never zooms (index.html, main.jsx, index.css), but a photo inside this
// wrapper grows under two fingers, floating above everything with the page
// dimmed behind, and settles back into place when they let go.
// Wrap a photo, or a row of them; the photo under the first finger is the one.

const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const mid = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
const SETTLE = 280;

function radiusOf(img) {
  for (let el = img, i = 0; el && i < 3; el = el.parentElement, i++) {
    const r = getComputedStyle(el).borderRadius;
    if (r && r !== "0px") return r;
  }
  return "0px";
}

export default function PinchZoom({ as = "div", className = "", children }) {
  const Tag = as;
  const wrap = useRef(null);
  const live = useRef(null); // the pinch under way: { img, d0, m0 }
  const pic = useRef(null);
  const shade = useRef(null);
  const [shown, setShown] = useState(null); // { src, rect, fit, radius, origin }

  useEffect(() => {
    const el = wrap.current;
    let timer;
    const start = (e) => {
      if (e.touches.length !== 2 || live.current) return;
      const [a, b] = e.touches;
      const t = a.target;
      const img = t.closest?.("img") || t.querySelector?.("img");
      if (!img || !el.contains(img) || !img.naturalWidth) return;
      clearTimeout(timer);
      const rect = img.getBoundingClientRect();
      const m0 = mid(a, b);
      live.current = { img, d0: Math.max(dist(a, b), 1), m0 };
      img.style.visibility = "hidden";
      setShown({
        src: img.currentSrc || img.src,
        rect,
        fit: getComputedStyle(img).objectFit,
        radius: radiusOf(img),
        origin: `${m0.x - rect.left}px ${m0.y - rect.top}px`,
      });
    };
    const move = (e) => {
      const p = live.current;
      if (!p) return;
      e.preventDefault(); // no scrolling while pinching
      if (e.touches.length < 2) return;
      const [a, b] = e.touches;
      const s = Math.min(4, Math.max(1, dist(a, b) / p.d0));
      const m = mid(a, b);
      if (pic.current) pic.current.style.transform = `translate(${m.x - p.m0.x}px, ${m.y - p.m0.y}px) scale(${s})`;
      if (shade.current) shade.current.style.opacity = String(Math.min(0.75, (s - 1) * 0.75));
    };
    const end = (e) => {
      const p = live.current;
      if (!p || e.touches.length >= 2) return;
      live.current = null;
      const done = () => {
        p.img.style.visibility = "";
        setShown(null);
      };
      if (!pic.current) return done();
      pic.current.style.transition = `transform ${SETTLE}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      pic.current.style.transform = "none";
      if (shade.current) {
        shade.current.style.transition = `opacity ${SETTLE}ms ease-out`;
        shade.current.style.opacity = "0";
      }
      timer = setTimeout(done, SETTLE);
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      if (live.current) live.current.img.style.visibility = "";
    };
  }, []);

  return (
    <Tag ref={wrap} className={className}>
      {children}
      {shown &&
        createPortal(
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90]">
            <div ref={shade} className="absolute inset-0 bg-[#060812]" style={{ opacity: 0 }} />
            <img
              ref={pic}
              src={shown.src}
              alt=""
              referrerPolicy="no-referrer"
              className="fixed max-w-none will-change-transform"
              style={{
                left: shown.rect.left,
                top: shown.rect.top,
                width: shown.rect.width,
                height: shown.rect.height,
                objectFit: shown.fit,
                borderRadius: shown.radius,
                transformOrigin: shown.origin,
              }}
            />
          </div>,
          document.body,
        )}
    </Tag>
  );
}
