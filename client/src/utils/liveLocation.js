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
  clearShareNotice();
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

// Why a share stopped by itself (location access turned off), for Group info
// to say so. Kept for this visit only.
const STOPPED = "nostosa:sharing-stopped";
export function noteStopped(ids, why) {
  try {
    const all = JSON.parse(sessionStorage.getItem(STOPPED) || "{}");
    ids.forEach((id) => (all[id] = why));
    sessionStorage.setItem(STOPPED, JSON.stringify(all));
  } catch {
    /* storage off */
  }
}
export function stoppedWhy(groupId) {
  try {
    return JSON.parse(sessionStorage.getItem(STOPPED) || "{}")[groupId] || "";
  } catch {
    return "";
  }
}
export function forgetStopped(groupId) {
  try {
    const all = JSON.parse(sessionStorage.getItem(STOPPED) || "{}");
    delete all[groupId];
    sessionStorage.setItem(STOPPED, JSON.stringify(all));
  } catch {
    /* storage off */
  }
}

// A notification that stays in the phone's (or computer's) list while a share
// is on, so it isn't forgotten: asked for when a share starts (it needs a tap),
// shown through the service worker, replaced quietly when shares change and
// closed when they end. Tapping it opens the group's location part.
const NOTICE = "nostosa-location";
export const askToNotify = () => {
  try {
    if ("Notification" in window && Notification.permission === "default") return Notification.requestPermission().catch(() => "default");
  } catch {
    /* old browsers */
  }
  return Promise.resolve(typeof Notification === "undefined" ? "denied" : Notification.permission);
};
const worker = () => (navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve(null));
export async function showShareNotice(shares) {
  const ids = Object.keys(shares);
  try {
    if (!ids.length || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = await worker();
    if (!reg) return;
    const one = ids.length === 1 ? shares[ids[0]] : null;
    await reg.showNotification("Sharing your location", {
      tag: NOTICE,
      body: one
        ? `With ${one.name || "your group"}, ${untilText(one.until)}. Tap to see it or stop.`
        : `With ${ids.length} groups. Tap to see it or stop.`,
      icon: "/pwa-192.png",
      badge: "/pwa-192.png",
      silent: true,
      requireInteraction: true,
      data: { url: `/groups/${ids[0]}?view=info#location` },
    });
  } catch {
    /* notifications blocked or unsupported */
  }
}
export async function clearShareNotice() {
  try {
    const reg = await worker();
    const shown = reg ? await reg.getNotifications({ tag: NOTICE }) : [];
    shown.forEach((n) => n.close());
  } catch {
    /* nothing to close */
  }
}
