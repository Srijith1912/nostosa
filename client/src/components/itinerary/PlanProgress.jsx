import { useEffect, useState } from "react";
import { ProgressBar } from "../ui";

// While the AI drafts a trip. It can't say how far along it is, so the bar
// follows the time a plan usually takes (most arrive in 15–30 s): it moves
// quickly at first and slows as it nears 95%, never claiming to be done. The
// steps under it change with it. It's gone the moment the plan arrives.
const STEPS = [
  [0, "Reading your choices"],
  [20, "Planning the days"],
  [50, "Picking places for each day"],
  [80, "Putting it all together"],
];
const PACE = 11; // seconds: about 60% at 10 s, 85% at 20 s, 90% at 25 s

export default function PlanProgress() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setSeconds((Date.now() - started) / 1000), 250);
    return () => clearInterval(tick);
  }, []);
  const pct = 95 * (1 - Math.exp(-seconds / PACE));
  const step = STEPS.filter(([at]) => pct >= at).pop()[1];
  return (
    <div role="status" className="mt-8 rounded-card border border-line-soft bg-surface px-6 py-10 sm:px-10">
      <p className="font-display text-xl font-semibold text-text">Drafting your trip…</p>
      <ProgressBar className="mt-5" value={pct} label="Drafting your trip" note={step} />
      {seconds > 40 && <p className="mt-3 text-sm text-text-muted">Taking longer than usual. The server may be waking up.</p>}
    </div>
  );
}
