import { useEffect, useState } from "react";
import { getSharedPlaces, getTripPlaces } from "../../services/tripService";

const RETRY_MS = 3000;
const MAX_ASKS = 10; // about half a minute of looking up new places

// Place info for a saved trip's stops: { [place]: info | null }. New places
// take the server a second or two each, so while the answer says
// `incomplete` it asks again every few seconds and fills in as they arrive.
// `key` changes when the saved places or dates do (after an edit is saved).
export default function usePlaceInfo({ tripId, shareId, key }) {
  const [places, setPlaces] = useState({});

  useEffect(() => {
    if (!key || (!tripId && !shareId)) return undefined;
    let cancelled = false;
    let timer;
    let asks = 0;
    const ask = () => {
      asks += 1;
      (shareId ? getSharedPlaces(shareId) : getTripPlaces(tripId))
        .then((data) => {
          if (cancelled) return;
          setPlaces(data.places || {});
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
  }, [tripId, shareId, key]);

  return places;
}
