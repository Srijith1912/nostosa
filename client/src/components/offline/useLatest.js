import { useCallback, useEffect, useRef, useState } from "react";
import useOnline from "../../utils/useOnline";

const RETRY_MS = 20_000; // a sleeping server takes up to a minute to wake

// While a page shows the copy saved on this device, this gets the real data in
// the background: when the connection comes back, and every 20 seconds while
// online but unanswered. Nothing changes on screen until the page applies
// `latest` (the person taps "Show it"), so nobody loses their place.
// status: "none" (not on the copy) · "offline" · "waiting" (online, no answer
// yet) · "loading" · "ready"
export default function useLatest(active, fetchLatest) {
  const online = useOnline();
  const [state, setState] = useState({ status: "idle", data: null });
  const busy = useRef(false);

  const ask = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setState({ status: "loading", data: null });
    fetchLatest()
      // A copy again means still no answer
      .then((data) => setState(data?.offline ? { status: "failed", data: null } : { status: "ready", data }))
      .catch(() => setState({ status: "failed", data: null }))
      .finally(() => {
        busy.current = false;
      });
  }, [fetchLatest]);

  useEffect(() => {
    if (!active) return undefined;
    window.addEventListener("online", ask);
    return () => window.removeEventListener("online", ask);
  }, [active, ask]);

  // Online but no answer yet: try again now and then
  const waiting = active && online && (state.status === "idle" || state.status === "failed");
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(ask, RETRY_MS);
    return () => clearTimeout(timer);
  }, [waiting, ask, state]);

  const clear = useCallback(() => setState({ status: "idle", data: null }), []);
  let status = "none";
  if (active) status = !online ? "offline" : waiting ? "waiting" : state.status;
  return { status, latest: state.status === "ready" ? state.data : null, ask, clear };
}
