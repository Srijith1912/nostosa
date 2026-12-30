import { useEffect } from "react";

// Pages say "ask before reloading me" while they hold unsaved work (a trip
// being edited, a plan not saved yet), so pull to refresh doesn't throw it
// away without a word: it asks first, with the page's own words.
const blocks = []; // newest last

const DEFAULT_BODY = "What you haven't saved here will be lost.";

// The words of the newest block, or null when nothing is held
export const pullBlock = () => (blocks.length ? blocks[blocks.length - 1].body : null);

// body: what's lost, said in a sentence or two.
// unload: also have the browser ask before a reload or closing the tab (its
// own words; no page can set them).
export function usePullBlock(active, { body = DEFAULT_BODY, unload = false } = {}) {
  useEffect(() => {
    if (!active) return undefined;
    const me = { body };
    blocks.push(me);
    const ask = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    if (unload) window.addEventListener("beforeunload", ask);
    return () => {
      blocks.splice(blocks.indexOf(me), 1);
      if (unload) window.removeEventListener("beforeunload", ask);
    };
  }, [active, body, unload]);
}
