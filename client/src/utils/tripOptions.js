// Planner choices, shared by the Planner form and the trip pages that describe
// a trip. Values match what the server's generate prompt and Trip model accept.

export const BUDGET_OPTIONS = [
  { value: "budget", label: "Budget", helper: "Hostels, street food, public transit" },
  { value: "moderate", label: "Moderate", helper: "Mid-range hotels, mix of dining" },
  { value: "luxury", label: "Luxury", helper: "Premium stays, fine dining" },
];

// Stored as `travelStyle`; shown to people as "Pace"
export const PACE_OPTIONS = [
  { value: "relaxed", label: "Relaxed" },
  { value: "balanced", label: "Balanced" },
  { value: "adventurous", label: "Adventurous" },
  { value: "packed", label: "Packed" },
];

export const TRAVELLER_OPTIONS = [
  { value: "solo", label: "Solo", color: "teal" },
  { value: "couple", label: "Couple", color: "blossom" },
  { value: "friends", label: "Friends", color: "violet" },
  { value: "family", label: "Family", color: "coral" },
];

// Each interest keeps one label colour, so it reads the same everywhere
export const INTERESTS = [
  { value: "Food", color: "coral" },
  { value: "Culture", color: "violet" },
  { value: "Nature", color: "teal" },
  { value: "Adventure", color: "lime" },
  { value: "History", color: "amber" },
  { value: "Shopping", color: "blossom" },
  { value: "Nightlife", color: "sky" },
  { value: "Art", color: "violet" },
];

const labelOf = (options, value) => options.find((o) => o.value === value)?.label;
export const budgetLabel = (v) => labelOf(BUDGET_OPTIONS, v) || v;
export const paceLabel = (v) => labelOf(PACE_OPTIONS, v) || v;
export const travellersLabel = (v) => labelOf(TRAVELLER_OPTIONS, v);

// "Dec 25 – Dec 29, 2026" for a trip starting on startDate (a "2026-12-25"
// string or a stored ISO date), or null without a start date. Read as a local
// date so the day doesn't shift with the time zone.
export const formatTripDates = (startDate, duration) => {
  if (!startDate) return null;
  const [y, m, d] = String(startDate).slice(0, 10).split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + (Number(duration) || 1) - 1);
  const day = { month: "short", day: "numeric" };
  const withYear = { ...day, year: "numeric" };
  if (start.getTime() === end.getTime()) return start.toLocaleDateString(undefined, withYear);
  return `${start.toLocaleDateString(undefined, day)} – ${end.toLocaleDateString(undefined, withYear)}`;
};

// Hero chips for a trip's choices: budget, pace, who's travelling, interests
export const tripChips = ({ budget, travelStyle, travellers, interests = [] }) =>
  [
    budget && `${budgetLabel(budget)} budget`,
    travelStyle && `${paceLabel(travelStyle)} pace`,
    travellersLabel(travellers),
    ...interests,
  ].filter(Boolean);
