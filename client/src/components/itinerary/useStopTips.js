import { useEffect, useMemo, useRef, useState } from "react";
import { makeStopTips } from "../../services/tripService";
import { placeLabel } from "../../utils/places";

// A stop's key in trip.stopTips (the server makes it the same way)
export const tipKey = (day, title) => `${day}|${String(title || "").trim().toLowerCase()}`;

// One line for each stop on a saved trip that has no place info (a meal, a
// walk, free time): a tip or a fact, and for a meal or free time a question
// for the AI. The server makes them once and keeps them on the trip, so this
// only asks for stops that don't have one yet, a moment after the place info
// settles. Answers { [tipKey]: { tip, ask } }.
export default function useStopTips({ tripId, saved, days, places, enabled }) {
  const [fetched, setFetched] = useState({ tripId: null, list: [] });
  const tips = useMemo(() => {
    const map = {};
    for (const t of [...(saved || []), ...(fetched.tripId === tripId ? fetched.list : [])]) {
      if (t?.key && t.tip && !map[t.key]) map[t.key] = t;
    }
    return map;
  }, [saved, fetched, tripId]);

  // Stops with no place to look up, or whose lookup found nothing
  const needed = useMemo(
    () =>
      (days || []).flatMap((d, day) =>
        (d.activities || [])
          .filter((a) => {
            if (!a?.title?.trim()) return false;
            const label = placeLabel(a);
            return !label || (label in places && places[label] === null);
          })
          .map((a) => ({ day, title: a.title.trim() }))
          .filter((s) => !tips[tipKey(s.day, s.title)]),
      ),
    [days, places, tips],
  );

  const asked = useRef(new Set()); // asked this visit, so a failure isn't retried on every poll
  useEffect(() => {
    if (!enabled || !tripId) return undefined;
    const fresh = needed.filter((s) => !asked.current.has(`${tripId}:${tipKey(s.day, s.title)}`));
    if (!fresh.length) return undefined;
    const timer = setTimeout(() => {
      fresh.forEach((s) => asked.current.add(`${tripId}:${tipKey(s.day, s.title)}`));
      makeStopTips(tripId, fresh.slice(0, 40))
        .then((list) => setFetched({ tripId, list }))
        // A tip is extra: without one the stop reads as before
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [needed, enabled, tripId]);

  return tips;
}
