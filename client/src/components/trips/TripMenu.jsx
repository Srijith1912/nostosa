import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Copy, Eye, EyeOff, MoreVertical, Pencil, Share2, Trash2 } from "lucide-react";
import { phaseOf } from "./tripData";

const ITEM = 44;
const WIDTH = 224;

// A trip's ⋮ menu. It opens below the button, or above it when there isn't
// room below, and lines up with whichever side keeps it on screen.
// onAction(kind, trip): edit, duplicate, dates, share, profile, delete.
// A group trip someone else made opens, copies, or goes on your own profile
// (only while its maker has the public link on). Yours you can always delete,
// even when it's in a group.
export default function TripMenu({ trip, onAction }) {
  const [open, setOpen] = useState(null); // null, or { up, left }
  const ref = useRef(null);
  const theirs = trip.mine === false;
  // An item can carry a hint, which also means it can't be used yet
  const maker = trip.madeBy?.split(" ")[0] || "its maker";
  const items = theirs ? [
    ["edit", "Open trip", Pencil],
    ["duplicate", "Make my own copy", Copy],
    [
      "profile",
      trip.showOnProfile ? "Hide from my profile" : "Show on my profile",
      trip.showOnProfile ? EyeOff : Eye,
      undefined,
      !trip.shareId && !trip.showOnProfile ? `Ask ${maker} to turn on the trip's link first.` : "",
    ],
  ] : [
    ["edit", "Edit itinerary", Pencil],
    ["duplicate", "Duplicate", Copy],
    phaseOf(trip) === "someday" && ["dates", "Pick dates", CalendarPlus],
    ["share", "Copy share link", Share2],
    ["profile", trip.showOnProfile ? "Hide from profile" : "Show on profile", trip.showOnProfile ? EyeOff : Eye],
    ["delete", "Delete", Trash2, "text-coral-soft light:text-coral-deep"],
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
    const height = items.length * ITEM + 14 + (items.some((x) => x[4]) ? 36 : 0);
    // The phone's bottom bar covers the foot of the screen (--nav-bottom is its height)
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-bottom")) || 0;
    const below = window.innerHeight - bar - box.bottom;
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
          className={`absolute z-30 w-56 rounded-field border border-line bg-surface py-1.5 shadow-float menu-grow ${open.up ? "bottom-12" : "top-12"} ${open.left ? "left-0" : "right-0"} ${open.up ? (open.left ? "origin-bottom-left" : "origin-bottom-right") : open.left ? "origin-top-left" : "origin-top-right"}`}
        >
          {items.map(([kind, label, icon, look = "text-text", hint]) => {
            const Icon = icon;
            if (hint) {
              return (
                <button
                  key={kind}
                  type="button"
                  role="menuitem"
                  aria-disabled="true"
                  aria-describedby={`hint-${kind}-${trip._id}`}
                  className="flex min-h-[44px] w-full cursor-default items-start gap-3 px-4 py-2.5 text-left text-sm font-medium text-text-muted"
                >
                  <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>
                    <span className="block">{label}</span>
                    <span id={`hint-${kind}-${trip._id}`} className="mt-0.5 block text-[12px] font-normal leading-snug text-text-2">{hint}</span>
                  </span>
                </button>
              );
            }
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
