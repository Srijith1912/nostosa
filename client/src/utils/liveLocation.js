import { useSyncExternalStore } from "react";

// Share my location: which groups this device is sharing with, and until when.
// Kept in localStorage (nostosa:sharing → { [groupId]: { until, name } }), so a
// share carries on when the app opens again; components/LocationSharer.jsx
// sends the points while the app is open. until is an ISO time, or null for
// "until I stop". Logging out stops them all.

const KEY = "nostosa:sharing";
const EVENT = "nostosa:sharing";
export const MAX_SHARE_MINUTES = 8 * 60;

function read() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "{}");
    const now = Date.now();
    return Object.fromEntries(Object.entries(all).filter(([, s]) => s && (!s.until || new Date(s.until).getTime() > now)));
  } catch {
    return {};
  }
}
function write(all) {
  try {
    if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage off */
  }
  cache = null;
  window.dispatchEvent(new Event(EVENT));
}

export const activeShares = () => read();
export const shareFor = (groupId) => read()[groupId] || null;
export function startSharing(groupId, name, minutes) {
  const until = minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null;
  write({ ...read(), [groupId]: { until, name } });
  return until;
}
export function stopSharing(groupId) {
  const all = read();
  delete all[groupId];
  write(all);
}
// Logging out: every share stops, on the server too (the token is read now,
// before the login is wiped)
export function forgetShares() {
  const token = localStorage.getItem("token");
  Object.keys(read()).forEach((id) =>
    fetch(`${import.meta.env.VITE_API_URL || ""}/api/groups/${id}/location`, {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      keepalive: true,
    }).catch(() => {}),
  );
  write({});
}

// The shares as React state (re-renders when one starts, stops or ends)
let cache = null;
const snapshot = () => {
  const raw = (() => {
    try {
      return localStorage.getItem(KEY) || "";
    } catch {
      return "";
    }
  })();
  if (!cache || cache.raw !== raw) cache = { raw, value: read() };
  return cache.value;
};
const subscribe = (fn) => {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  const t = setInterval(() => {
    cache = null; // a share's time running out
    fn();
  }, 30000);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
    clearInterval(t);
  };
};
export const useShares = () => useSyncExternalStore(subscribe, snapshot);

// "until 5:30 PM", "until you stop"
export const untilText = (until) =>
  until ? `until ${new Date(until).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "until you stop";
