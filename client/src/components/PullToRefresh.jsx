import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { pullBlock } from "../utils/pullBlock";
import { ConfirmDialog } from "./ui";

// Pull to refresh (touch screens): at the very top of a page, pull down and a
// space opens with a spinner; let go past the line and the page reloads. Online
// that's fresh data; offline the app starts again from the copies on this
// device. The installed app has no reload button, so this is it.
// While a page holds unsaved work (usePullBlock) it asks first, in that page's
// words. Never from inside a popup, the map, a text field or a box that
// scrolls on its own.

const START = 8; // px of finger travel before it counts as a pull
const TRIGGER = 72; // the space it takes to refresh
const MAX = 110;
const HOLD = 60; // the space kept open while it reloads

// A moment for the spinner to show, then a fresh start of this page
const reloadSoon = () => setTimeout(() => window.location.reload(), 300);

const SKIP = '[role="dialog"], [role="alertdialog"], .mapboxgl-map, [data-no-pull], input, textarea, select, [contenteditable="true"]';

// Inside something that scrolls by itself and isn't at its top
function scrolledInside(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollTop > 0) {
      const { overflowY } = getComputedStyle(n);
      if (overflowY === "auto" || overflowY === "scroll") return true;
    }
  }
  return false;
}

// dusk: the space takes the hero's dusk colour (pages whose navbar floats in white over a photo)
export default function PullToRefresh({ dusk = false }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [anchor, setAnchor] = useState(0); // where the opened space starts on screen
  const [asking, setAsking] = useState(null); // the unsaved work's words, while we ask
  const space = useRef(null);
  const touch = useRef(null); // { y, x, pulling, top }
  const shown = useRef(0);

  useEffect(() => {
    if (busy || !("ontouchstart" in window || navigator.maxTouchPoints > 0)) return undefined;

    const show = (px) => {
      shown.current = px;
      setPull(px);
    };
    const onStart = (e) => {
      touch.current = null;
      if (e.touches.length !== 1 || window.scrollY > 0) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target && (target.closest(SKIP) || scrolledInside(target))) return;
      const t = e.touches[0];
      touch.current = { y: t.clientY, x: t.clientX, pulling: false };
    };
    const onMove = (e) => {
      const s = touch.current;
      if (!s) return;
      const t = e.touches[0];
      const dy = t.clientY - s.y;
      const dx = t.clientX - s.x;
      if (!s.pulling) {
        if (dy < START) {
          // Scrolling up or sideways: not a pull
          if (dy < -4 || Math.abs(dx) > 10) touch.current = null;
          return;
        }
        if (Math.abs(dx) > dy || window.scrollY > 0) {
          touch.current = null;
          return;
        }
        s.pulling = true;
        setDragging(true);
        // The spinner goes in the opened space, below the navbar where it floats
        const spaceTop = space.current?.getBoundingClientRect().top ?? 0;
        const navBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
        setAnchor(Math.max(spaceTop, navBottom));
      }
      e.preventDefault(); // keep the browser's own bounce and pull out of it
      show(Math.min(MAX, (dy - START) * 0.55));
    };
    const onEnd = () => {
      const s = touch.current;
      touch.current = null;
      if (!s?.pulling) return;
      setDragging(false);
      if (shown.current >= TRIGGER) {
        const held = pullBlock();
        if (held) {
          show(0);
          setAsking(held);
          return;
        }
        setBusy(true);
        show(HOLD);
        reloadSoon();
      } else {
        show(0);
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [busy]);

  const ready = pull >= TRIGGER || busy;

  return (
    <>
      <div
        ref={space}
        aria-hidden="true"
        className={`${dusk ? "bg-[#211C45]" : ""} ${dragging ? "" : "transition-[height] duration-200 ease-out"}`}
        style={{ height: pull }}
      />
      {(pull > 0 || busy) && (
        <div
          className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
          style={{ top: anchor + Math.max(6, Math.min(pull, HOLD) / 2 - 20) }}
        >
          <span
            className={`grid h-10 w-10 place-items-center rounded-full border border-line bg-raised shadow-float transition-colors ${
              ready ? "text-accent" : "text-text-muted"
            }`}
            style={{ opacity: Math.min(1, pull / (TRIGGER * 0.6)) }}
          >
            <RotateCw
              size={18}
              aria-hidden="true"
              className={busy ? "animate-spin" : ""}
              style={busy ? undefined : { transform: `rotate(${pull * 3}deg)` }}
            />
          </span>
        </div>
      )}
      {asking && (
        <ConfirmDialog
          title="Reload the page?"
          body={asking}
          confirmLabel="Reload"
          cancelLabel="Stay here"
          onConfirm={() => {
            setAsking(null);
            setBusy(true);
            setPull(HOLD);
            reloadSoon();
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {busy && (
        <p role="status" className="sr-only">
          Refreshing
        </p>
      )}
    </>
  );
}
