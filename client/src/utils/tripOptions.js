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
