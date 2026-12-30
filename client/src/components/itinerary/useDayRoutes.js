import { useEffect, useMemo, useState } from "react";
import { placeLabel } from "../../utils/places";
import { walkingRoute } from "../../utils/routes";

// Walking routes for each day of a trip, from the map's pins:
// [{ stops: [{ index, label, lat, lng }], legs, line, estimated } | null]
// in day order. `index` is the activity's place in the day, so a stop list
// can show the walk between two stops that follow each other.
// pins: { [place]: { lat, lng } | null } from MapView's onPins, or null
// → { routes, loading }: loading while the walks for these pins are being
// worked out (not before the map has its pins: then nothing is known yet).
export default function useDayRoutes(days, pins) {
  const plan = useMemo(
    () =>
      (days || []).map((day) => {
        const stops = [];
        (day.activities || []).forEach((activity, index) => {
          const label = placeLabel(activity);
          const pin = label && pins?.[label];
          if (!pin) return;
          if (stops[stops.length - 1]?.label === label) return; // lunch and coffee at the same market
          stops.push({ index, label, lat: pin.lat, lng: pin.lng });
        });
        return stops;
      }),
    [days, pins],
  );
  const key = plan.map((stops) => stops.map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`).join(";")).join("|");

  const [found, setFound] = useState({ key: null, list: [] });
  useEffect(() => {
    if (!pins) return undefined;
    let cancelled = false;
    Promise.all(plan.map((stops) => walkingRoute(stops))).then((list) => {
      if (!cancelled) setFound({ key, list });
    });
    return () => {
      cancelled = true;
    };
  }, [plan, pins, key]);

  const routes = useMemo(
    () => (found.key === key ? found.list.map((route, i) => route && { ...route, stops: plan[i] }) : []),
    [found, key, plan],
  );
  return { routes, loading: Boolean(pins) && found.key !== key };
}
