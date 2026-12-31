import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "./ui";
import useOnline from "../utils/useOnline";

// Shown where something failed to load. It tries again by itself, three times
// (after 5, 10 and 20 seconds, counting down), then stops and asks: Try again
// starts three more. With no connection at all it doesn't count: it waits, and
// tries the moment the device is back online. `name` keeps the count for that
// load while the message comes and goes between tries; a failure more than 3
// minutes after the last starts again from the first try.
const WAITS = [5, 10, 20];
const tries = new Map(); // name → { n, at }

const triesFor = (name) => {
  const t = tries.get(name);
  return t && Date.now() - t.at < 3 * 60 * 1000 ? t.n : 0;
};

export default function AutoRetry({ name, onRetry, className = "" }) {
  const online = useOnline();
  const [n] = useState(() => triesFor(name));
  const [left, setLeft] = useState(WAITS[n] ?? 0);
  const gaveUp = n >= WAITS.length;

  const retry = (count) => {
    tries.set(name, { n: count, at: Date.now() });
    onRetry();
  };

  useEffect(() => {
    if (gaveUp || !online) return undefined;
    const tick = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(tick);
  }, [gaveUp, online]);

  useEffect(() => {
    if (!gaveUp && online && left <= 0) retry(n + 1);
    // retry only matters when the countdown ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, gaveUp, online]);

  // Back online after waiting: try straight away (not counted)
  const [wasOffline, setWasOffline] = useState(!online);
  if (!online && !wasOffline) setWasOffline(true);
  useEffect(() => {
    if (online && wasOffline) retry(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, wasOffline]);

  return (
    <div role="status" className={`flex flex-col items-center gap-3 text-sm text-text-2 ${className}`}>
      {!online ? (
        <p>You're offline. It'll load as soon as you're back online.</p>
      ) : gaveUp ? (
        <>
          <p>Still can't connect. Want to try again?</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => retry(0)}>
            Try again
          </Button>
        </>
      ) : (
        <p className="tabular-nums">
          Trying again in {Math.max(0, left)}s… <span className="text-text-muted">(try {n + 1} of {WAITS.length})</span>
        </p>
      )}
    </div>
  );
}
