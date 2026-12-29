import { useEffect, useState } from "react";
import { getSharedPlaces, getTripPlaces, previewPlaces } from "../../services/tripService";
import { savedTrip } from "../../utils/offline";

const RETRY_MS = 3000;
const MAX_ASKS = 10; // about half a minute of looking up new places

// What this device kept from last time, so the lines show at once
const keptFor = (tripId) => (tripId && savedTrip(tripId)?.places) || {};

// Place info for a saved trip's stops: { [place]: info | null }. It starts
// with what this device saved last time (instant), then asks the server. New
// places take the server a second or two each, so while the answer says
// `incomplete` it asks again every few seconds and fills in as they arrive.
// `key` changes when the saved places or dates do (after an edit is saved).
// plan (the Planner, nothing saved yet): { destination, startDate, days },
// sent with each ask (memoise it on `key`, which changes when its places or dates do).
export default function usePlaceInfo({ tripId, shareId, plan, key }) {
  const [state, setState] = useState(() => ({ tripId, places: keptFor(tripId) }));
  // Another trip: start again from what's kept for it
  let current = state;
  if (state.tripId !== tripId) {
    current = { tripId, places: keptFor(tripId) };
    setState(current);
  }

  useEffect(() => {
    if (!key || (!tripId && !shareId && !plan)) return undefined;
    let cancelled = false;
    let timer;
    let asks = 0;
    const ask = () => {
      asks += 1;
      (plan ? previewPlaces(plan) : shareId ? getSharedPlaces(shareId) : getTripPlaces(tripId))
        .then((data) => {
          if (cancelled) return;
          // Keep the saved lines for places the server is still looking up
          setState((s) => ({ ...s, places: data.incomplete ? { ...s.places, ...data.places } : data.places || {} }));
          if (data.incomplete && asks < MAX_ASKS) timer = setTimeout(ask, RETRY_MS);
        })
        // Place info is extra: if it can't load, the plan reads as before.
        .catch(() => {});
    };
    ask();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tripId, shareId, key, plan]);

  return current.places;
}
