import { useEffect, useMemo, useRef, useState } from "react";
import { makeStopTips, previewStopTips } from "../../services/tripService";
import { placeLabel } from "../../utils/places";

// A stop's key in trip.stopTips (the server makes it the same way)
export const tipKey = (day, title) => `${day}|${String(title || "").trim().toLowerCase()}`;

// One line for each stop that has no place info (a meal, a walk, free time):
// a tip or a fact, and for a meal or free time a question for the AI.
// A saved trip (tripId): the server makes them once and keeps them on the trip.
// The Planner (plan: { destination, days }, nothing saved yet): the server
// makes them without keeping them; saving the trip sends them along.
// Either way this asks only for stops that don't have one yet, a moment after
// the place info settles.
// → { tips: { [tipKey]: { key, tip, ask } }, waiting: Set of tipKeys still being made }
export default function useStopTips({ tripId, plan, saved, days, places, enabled }) {
  // Whose tips these are: the trip, or the Planner's destination
  const owner = tripId || (plan?.destination ? `plan:${plan.destination}` : null);
  const [fetched, setFetched] = useState({ owner: null, list: [] });
  const [done, setDone] = useState({ owner: null, keys: new Set() }); // asked, answered or not
  const tips = useMemo(() => {
    const map = {};
    for (const t of [...(saved || []), ...(fetched.owner === owner ? fetched.list : [])]) {
      if (t?.key && t.tip && !map[t.key]) map[t.key] = t;
    }
    return map;
  }, [saved, fetched, owner]);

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
    if (!enabled || !owner) return undefined;
    const fresh = needed.filter((s) => !asked.current.has(`${owner}:${tipKey(s.day, s.title)}`));
    if (!fresh.length) return undefined;
    const timer = setTimeout(() => {
      const batch = fresh.slice(0, 40);
      batch.forEach((s) => asked.current.add(`${owner}:${tipKey(s.day, s.title)}`));
      const finish = () =>
        setDone((d) => {
          const keys = new Set(d.owner === owner ? d.keys : []);
          batch.forEach((s) => keys.add(tipKey(s.day, s.title)));
          return { owner, keys };
        });
      const ask = tripId
        ? makeStopTips(tripId, batch)
        : previewStopTips({ destination: plan.destination, days: plan.days, stops: batch });
      ask
        .then((list) =>
          // A saved trip answers its whole list; the Planner only the new ones
          setFetched((f) => ({ owner, list: tripId ? list : [...(f.owner === owner ? f.list : []), ...list] })),
        )
        // A tip is extra: without one the stop reads as before
        .catch(() => {})
        .finally(finish);
    }, 1500);
    return () => clearTimeout(timer);
  }, [needed, enabled, owner, tripId, plan]);

  const waiting = useMemo(() => {
    const finished = done.owner === owner ? done.keys : new Set();
    return new Set(enabled ? needed.map((s) => tipKey(s.day, s.title)).filter((k) => !finished.has(k)) : []);
  }, [needed, done, owner, enabled]);

  return { tips, waiting };
}
