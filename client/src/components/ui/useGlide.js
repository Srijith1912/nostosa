import { useLayoutEffect, useRef } from "react";

// The highlight that glides to the chosen option (Segmented, Tabs). Put `row`
// on the container (position: relative), `data-glide` on each option and
// `mark` on an empty element with the `glide-mark` class: it's moved over the
// option at `index` (hidden at -1). bar: only a 2px line along the option's
// bottom (underline tabs). `shape` is anything that changes the options'
// sizes (their labels, counts), so the mark is measured again. It jumps into
// place the first time and glides after that; Reduce motion: no glide.
export default function useGlide(index, { bar = false, shape = "" } = {}) {
  const row = useRef(null);
  const mark = useRef(null);

  useLayoutEffect(() => {
    const r = row.current;
    const m = mark.current;
    if (!r || !m) return undefined;
    const options = () => [...r.children].filter((el) => el.hasAttribute("data-glide"));
    const place = () => {
      const el = options()[index];
      if (!el) {
        m.style.opacity = "0";
        return;
      }
      m.style.opacity = "1";
      m.style.width = `${el.offsetWidth}px`;
      m.style.height = bar ? "2px" : `${el.offsetHeight}px`;
      const y = bar ? el.offsetTop + el.offsetHeight - 2 : el.offsetTop;
      m.style.transform = `translate(${el.offsetLeft}px, ${y}px)`;
    };
    place();
    const raf = requestAnimationFrame(() => {
      m.dataset.ready = "true";
    });
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    if (watch) {
      watch.observe(r);
      options().forEach((el) => watch.observe(el));
    }
    return () => {
      cancelAnimationFrame(raf);
      watch?.disconnect();
    };
  }, [index, bar, shape]);

  return { row, mark };
}
