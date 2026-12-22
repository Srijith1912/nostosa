// The API sleeps when nobody has used it for a while, and waking it can take
// up to a minute (longer on a bad day).

export const API_TIMEOUT = 90_000;

const PING = `${import.meta.env.VITE_API_URL || ""}/api/test`;
const PING_AGAIN_AFTER = 5 * 60 * 1000;
let lastPing = 0;

// Start waking the server without waiting for it, so it's often ready by the
// time someone logs in. no-cors: only the request matters, not the answer.
export function wakeServer() {
  if (lastPing && Date.now() - lastPing < PING_AGAIN_AFTER) return;
  lastPing = Date.now();
  fetch(PING, { mode: "no-cors" }).catch(() => {
    lastPing = 0;
  });
}

export const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

// What to tell the person when a request fails. `offline` is said instead
// when the device has no connection at all.
export function errorText(err, fallback, offline = "You're offline. Connect to the internet, then try again.") {
  if (err?.response) return err.response.data?.message || fallback;
  if (isOffline()) return offline;
  if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") {
    return "The server is taking too long to answer. Wait a minute, then try again.";
  }
  if (err.request) return "Couldn't reach the server. Check your connection, then try again in a minute.";
  return fallback;
}
