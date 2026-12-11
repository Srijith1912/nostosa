// Label palette helpers (docs/DESIGN_SYSTEM.md §2.2).
// Class strings are written out in full so Tailwind can find them.

export const LABEL_COLORS = ["sky", "teal", "violet", "coral", "amber", "lime", "blossom"];

// solid: pill background + dark text · tint: 16% background + readable text in
// both themes · text: coloured text only · dot: 8px category dot ·
// border: 1px solid border (selected interest chips).
export const LABEL_CLASSES = {
  sky: {
    solid: "bg-sky text-sky-ink",
    tint: "bg-sky/[0.16] text-sky-soft light:text-sky-deep",
    text: "text-sky-soft light:text-sky-deep",
    dot: "bg-sky",
    border: "border-sky",
  },
  teal: {
    solid: "bg-teal text-teal-ink",
    tint: "bg-teal/[0.16] text-teal-soft light:text-teal-deep",
    text: "text-teal-soft light:text-teal-deep",
    dot: "bg-teal",
    border: "border-teal",
  },
  violet: {
    solid: "bg-violet text-violet-ink",
    tint: "bg-violet/[0.16] text-violet-soft light:text-violet-deep",
    text: "text-violet-soft light:text-violet-deep",
    dot: "bg-violet",
    border: "border-violet",
  },
  coral: {
    solid: "bg-coral text-coral-ink",
    tint: "bg-coral/[0.16] text-coral-soft light:text-coral-deep",
    text: "text-coral-soft light:text-coral-deep",
    dot: "bg-coral",
    border: "border-coral",
  },
  amber: {
    solid: "bg-amber text-amber-ink",
    tint: "bg-amber/[0.16] text-amber-soft light:text-amber-deep",
    text: "text-amber-soft light:text-amber-deep",
    dot: "bg-amber",
    border: "border-amber",
  },
  lime: {
    solid: "bg-lime text-lime-ink",
    tint: "bg-lime/[0.16] text-lime-soft light:text-lime-deep",
    text: "text-lime-soft light:text-lime-deep",
    dot: "bg-lime",
    border: "border-lime",
  },
  blossom: {
    solid: "bg-blossom text-blossom-ink",
    tint: "bg-blossom/[0.16] text-blossom-soft light:text-blossom-deep",
    text: "text-blossom-soft light:text-blossom-deep",
    dot: "bg-blossom",
    border: "border-blossom",
  },
};

export const labelClasses = (color) => LABEL_CLASSES[color] || LABEL_CLASSES.violet;

// Stable colour for a string (user id, destination name…).
export const colorForSeed = (seed = "") => {
  let hash = 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return LABEL_COLORS[hash % LABEL_COLORS.length];
};

// Itinerary days cycle in this order; use it for the day pill, the day's map
// pins and the day filter chip.
export const DAY_COLORS = ["sky", "teal", "violet", "coral", "blossom", "lime", "amber"];
export const colorForDay = (dayIndex = 0) =>
  DAY_COLORS[((dayIndex % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];

// Hex values, for places that can't use classes (map pins, SVG).
export const LABEL_HEX = {
  sky: "#79B8F4",
  teal: "#5CCAB8",
  violet: "#B39BF5",
  coral: "#F28B7A",
  amber: "#F4A85C",
  lime: "#BFDB7A",
  blossom: "#F08DBD",
};
