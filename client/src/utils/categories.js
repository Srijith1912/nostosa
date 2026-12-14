import { Grape, Landmark, Mountain, PawPrint, UtensilsCrossed, Waves } from "lucide-react";

// Explore categories (docs/DESIGN_SYSTEM.md §6.1). The keys match the
// `categories` field in server/data/destinations.js and the AI trending prompt.
export const CATEGORIES = [
  { key: "summits", label: "Summits", color: "teal", icon: Mountain },
  { key: "coastlines", label: "Coastlines", color: "sky", icon: Waves },
  { key: "old-towns", label: "Old Towns", color: "violet", icon: Landmark },
  { key: "wildlands", label: "Wildlands", color: "lime", icon: PawPrint },
  { key: "feasts", label: "Feasts", color: "coral", icon: UtensilsCrossed },
  { key: "countryside", label: "Countryside", color: "amber", icon: Grape },
];

export const categoryFor = (key) => CATEGORIES.find((c) => c.key === key);

// Trending picks cached before categories existed only carry a vibe.
const VIBE_FALLBACK = { adventurous: "summits", peaceful: "countryside", relaxed: "coastlines" };

// The category shown on a destination's label chip: its first one.
export const primaryCategory = (dest = {}) =>
  categoryFor(dest.categories?.[0]) || categoryFor(dest.category) || categoryFor(VIBE_FALLBACK[dest.vibe]);
