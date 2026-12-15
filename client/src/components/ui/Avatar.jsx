import { useState } from "react";
import { colorForSeed, labelClasses } from "./labels";

// Avatar (docs/DESIGN_SYSTEM.md §2.2 and §4): the photo, or initials on a
// solid label colour picked from a stable hash. Pass seed={user id} when you
// have it; otherwise the name is used.
// size: 30 · 40 · 42 · 44 · 48 · 120 (spec sizes) or the older names
//       xs · sm · md · lg · xl · 2xl still used by unconverted pages.
// ring: true = the old white ring · "blossom" = the current user's own ring.

const SIZES = {
  30: "w-[30px] h-[30px] text-[11px]",
  40: "w-10 h-10 text-sm",
  42: "w-[42px] h-[42px] text-sm",
  44: "w-11 h-11 text-sm",
  48: "w-12 h-12 text-base",
  120: "w-[120px] h-[120px] text-4xl",
  xs: "w-8 h-8 text-xs",
  sm: "w-10 h-10 text-sm",
  md: "w-12 h-12 text-base",
  lg: "w-20 h-20 text-2xl",
  xl: "w-28 h-28 text-3xl",
  "2xl": "w-32 h-32 sm:w-40 sm:h-40 text-5xl",
};

const RINGS = {
  true: "ring-2 ring-white shadow-soft",
  blossom: "ring-2 ring-blossom ring-offset-2 ring-offset-bg",
};

const initialsFor = (name = "?") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "?";

export default function Avatar({ name, src, seed, size = "sm", ring = false, className = "" }) {
  const sizeClass = SIZES[size] || SIZES.sm;
  const ringClass = ring ? RINGS[ring] || RINGS.true : "";

  // Remember which URL failed to load, so a new src automatically gets a fresh try.
  const [failedSrc, setFailedSrc] = useState(null);

  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt={name || "User"}
        onError={() => setFailedSrc(src)}
        className={`${sizeClass} ${ringClass} rounded-full object-cover bg-raised shrink-0 ${className}`}
      />
    );
  }

  const color = labelClasses(colorForSeed(seed || name || "?"));
  return (
    <span
      className={`${sizeClass} ${ringClass} ${color.solid} rounded-full font-display font-bold flex items-center justify-center select-none shrink-0 ${className}`}
    >
      {initialsFor(name)}
    </span>
  );
}
