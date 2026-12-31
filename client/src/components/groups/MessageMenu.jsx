import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

// The options for one chat message, as a small menu by the message: opened by
// holding the message on a touch screen, or with its ⋯ (or a right-click)
// where there's a mouse. at: { x, y } on the screen, where it was opened.
// items: [{ icon, label, onClick, danger, gap }] (gap draws a line above it).
// note: a short line under the items. touch: opened by a hold, so the finger
// lifting straight after doesn't count as a tap on an item. keyboard: opened
// with Enter or Space, so the first item takes the focus (otherwise the menu
// itself does, and the arrow keys still move through it).
const WIDTH = 232;

export default function MessageMenu({ at, label, items, note, touch = false, keyboard = false, onClose }) {
  const box = useRef(null);
  const close = useRef(onClose);
  const openedAt = useRef(0);
  useEffect(() => {
    close.current = onClose;
  });

  // Below the point, or above it when there's no room; never off the screen.
  // Placed straight on the element before it's painted.
  useLayoutEffect(() => {
    const el = box.current;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const bottomBar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-bottom")) || 0;
    const room = window.innerHeight - bottomBar - 8;
    const left = Math.min(Math.max(8, at.x - WIDTH / 2), vw - WIDTH - 8);
    let top = at.y + 10;
    let up = false;
    if (top + h > room) {
      top = Math.max(8, at.y - h - 10);
      up = true;
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.visibility = "";
    // It grows out of the point that was held or clicked
    el.style.transformOrigin = `${Math.round(at.x - left)}px ${up ? "100%" : "0"}`;
    el.classList.add("menu-grow");
  }, [at.x, at.y]);

  useEffect(() => {
    openedAt.current = Date.now();
    const before = document.activeElement;
    const el = box.current;
    ((keyboard && el.querySelector("[role=menuitem]")) || el).focus({ preventScroll: true });
    const away = (e) => !el.contains(e.target) && close.current();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      const all = [...el.querySelectorAll("[role=menuitem]")];
      const i = all.indexOf(document.activeElement);
      const down = e.key === "ArrowDown";
      const next =
        e.key === "Home" ? 0
        : e.key === "End" ? all.length - 1
        : i < 0 ? (down ? 0 : all.length - 1)
        : (i + (down ? 1 : -1) + all.length) % all.length;
      all[next]?.focus();
    };
    const gone = () => close.current();
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("wheel", gone, { capture: true, passive: true });
    window.addEventListener("resize", gone);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("wheel", gone, { capture: true });
      window.removeEventListener("resize", gone);
      if (document.activeElement === document.body || el.contains(document.activeElement)) before?.focus?.({ preventScroll: true });
    };
  }, [keyboard]); // one menu, one way of opening (each open is a new menu)

  return createPortal(
    <div
      ref={box}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      style={{ left: 0, top: 0, width: WIDTH, visibility: "hidden" }}
      className="fixed z-[70] rounded-field border border-line bg-surface py-1.5 shadow-float outline-none"
    >
      {items.map(({ icon, label: text, onClick, danger, gap }) => {
        const Icon = icon;
        return (
        <button
          key={text}
          type="button"
          role="menuitem"
          onClick={() => {
            // The finger that held the message lifting off isn't a choice
            if (touch && Date.now() - openedAt.current < 400) return;
            onClose();
            onClick();
          }}
          className={`flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium outline-none transition hover:bg-raised focus-visible:bg-raised ${gap ? "mt-1.5 border-t border-line-soft pt-1.5" : ""} ${danger ? "text-coral-soft light:text-coral-deep" : "text-text"}`}
        >
          <Icon size={18} aria-hidden="true" className="shrink-0" />
          {text}
        </button>
        );
      })}
      {note && <p className="border-t border-line-soft px-4 pb-1 pt-2 text-[12px] leading-snug text-text-muted">{note}</p>}
    </div>,
    document.body,
  );
}
