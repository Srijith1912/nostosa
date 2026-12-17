import { useEffect, useState } from "react";
import { getSpots } from "../../services/geoService";

const PER_ASK = 40; // the server's limit
const MAX_ASKS = 12;

// Where places are: { [place]: { lat, lng, name, country } | null }. New places
// are looked up one at a time on the server, so they arrive in steps.
export default function usePlaceSpots(places) {
  const [spots, setSpots] = useState({});
  const key = [...new Set(places.filter(Boolean))].sort().join("\n");

  useEffect(() => {
    if (!key) return undefined;
    let stopped = false;
    let timer;
    const ask = async (left, asksLeft) => {
      let known = {};
      try {
        known = (await getSpots(left.slice(0, PER_ASK))).spots;
      } catch {
        // The pins are an extra: try again, and go without if it keeps failing
      }
      if (stopped) return;
      setSpots((s) => ({ ...s, ...known }));
      const rest = left.filter((p) => !(p in known));
      if (rest.length && asksLeft > 1) timer = setTimeout(() => ask(rest, asksLeft - 1), 1500);
    };
    ask(key.split("\n"), MAX_ASKS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [key]);

  return spots;
}
