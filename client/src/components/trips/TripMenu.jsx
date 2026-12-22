import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Copy, Eye, EyeOff, MoreVertical, Pencil, Share2, Trash2 } from "lucide-react";
import { phaseOf } from "./tripData";

const ITEM = 44;
const WIDTH = 224;

// A trip's ⋮ menu. It opens below the button, or above it when there isn't
// room below, and lines up with whichever side keeps it on screen.
// onAction(kind, trip): edit, duplicate, dates, share, profile, delete.
// A group trip someone else made only opens or copies; one of yours that's in
// a group can't be deleted from here (its group decides that).
export default function TripMenu({ trip, onAction }) {
  const [open, setOpen] = useState(null); // null, or { up, left }
  const ref = useRef(null);
  const theirs = trip.mine === false;
  const items = theirs ? [
    ["edit", "Open trip", Pencil],
    ["duplicate", "Make my own copy", Copy],
  ] : [
    ["edit", "Edit itinerary", Pencil],
    ["duplicate", "Duplicate", Copy],
    phaseOf(trip) === "someday" && ["dates", "Pick dates", CalendarPlus],
    ["share", "Copy share link", Share2],
    ["profile", trip.showOnProfile ? "Hide from profile" : "Show on profile", trip.showOnProfile ? EyeOff : Eye],
    !trip.group && ["delete", "Delete", Trash2, "text-coral-soft light:text-coral-deep"],
  ].filter(Boolean);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(null);
    const key = (e) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      ref.current?.querySelector("button")?.focus();
    };
    const close = () => setOpen(null);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => {
    if (open) {
      setOpen(null);
      return;
    }
    const box = ref.current.getBoundingClientRect();
    const height = items.length * ITEM + 14;
    const below = window.innerHeight - box.bottom;
    const above = box.top - 72; // the navbar
    setOpen({ up: below < height + 8 && above > below, left: box.right < WIDTH + 12 });
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-label={`More for ${trip.title}`}
        aria-expanded={Boolean(open)}
        aria-haspopup="menu"
        onClick={toggle}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full text-text-muted transition hover:bg-raised hover:text-text"
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={trip.title}
          className={`absolute z-30 w-56 rounded-field border border-line bg-surface py-1.5 shadow-float ${open.up ? "bottom-12" : "top-12"} ${open.left ? "left-0" : "right-0"}`}
        >
          {items.map(([kind, label, icon, look = "text-text"]) => {
            const Icon = icon;
            return (
              <button
                key={kind}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(null);
                  onAction(kind, trip);
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 px-4 text-left text-sm font-medium hover:bg-raised ${look}`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
