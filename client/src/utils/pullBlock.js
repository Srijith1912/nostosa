import { useEffect } from "react";

// Pages say "don't reload me now" while they hold unsaved work (a trip being
// edited, a plan not saved yet), so pull to refresh can't throw it away.
const blocks = new Set();

export const pullBlocked = () => blocks.size > 0;

export function usePullBlock(active) {
  useEffect(() => {
    if (!active) return undefined;
    const me = {};
    blocks.add(me);
    return () => blocks.delete(me);
  }, [active]);
}
