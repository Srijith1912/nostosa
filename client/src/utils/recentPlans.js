// The last 3 trips planned or opened on this device, with what was picked,
// so the Planner can fill its form from one ("Plan again from"). Kept per
// device in localStorage; logging out wipes them (utils/offline.js).
const KEY = "nostosa:recent-plans";
const MAX = 3;

export function recentPlans() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((p) => p && typeof p.destination === "string" && p.destination) : [];
  } catch {
    return [];
  }
}

// A plan's choices, from the Planner's form or a saved trip
export function rememberPlan({ destination, duration, budget, travelStyle, travellers, interests }) {
  const place = String(destination || "").trim();
  if (!place) return;
  const plan = {
    destination: place,
    duration: Math.min(30, Math.max(1, Number(duration) || 3)),
    budget: budget || "moderate",
    travelStyle: travelStyle || "balanced",
    travellers: travellers || "",
    interests: Array.isArray(interests) ? interests.slice(0, 8) : [],
  };
  const same = (p) => p.destination.toLowerCase() === place.toLowerCase();
  try {
    localStorage.setItem(KEY, JSON.stringify([plan, ...recentPlans().filter((p) => !same(p))].slice(0, MAX)));
  } catch {
    /* storage off or full: nothing kept */
  }
}

export function forgetPlans() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage off */
  }
}
