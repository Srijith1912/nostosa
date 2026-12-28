import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

// A small ⋯ button with a menu below it. items: [{ label, icon, onClick, danger }]
export default function MoreMenu({ label, items, className = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="grid h-11 w-11 place-items-center rounded-full border border-line text-text-2 transition hover:bg-raised hover:text-text"
      >
        <MoreHorizontal size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="menu-in absolute right-0 top-12 z-30 w-60 max-w-[calc(100vw-2rem)] rounded-field border border-line bg-surface py-1.5 shadow-float">
          {items.map(({ label: text, icon, onClick, danger }) => {
            const Icon = icon;
            return (
              <button
                key={text}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onClick();
                }}
                className={`flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-[13px] font-medium hover:bg-raised ${danger ? "text-coral-soft light:text-coral-deep" : "text-text"}`}
              >
                <Icon size={15} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 truncate">{text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
