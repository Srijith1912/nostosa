import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CloudOff, RotateCw, Wifi } from "lucide-react";
import useOnline from "../utils/useOnline";

// A slim line under the navbar while the device has no connection, with a way
// to the trips saved on this device from any other page, and Refresh (the
// installed app has no reload button; a fresh start offline opens the saved
// copies at once).
// (floating: pinned to the bottom of the screen, for pages with a hero)
export function OfflineBanner({ floating = false }) {
  const online = useOnline();
  const { pathname } = useLocation();
  // "Back online" for a few seconds once the connection returns
  const [wasOff, setWasOff] = useState(!online);
  const [back, setBack] = useState(false);
  if (!online && !wasOff) setWasOff(true);
  if (online && wasOff) {
    setWasOff(false);
    setBack(true);
  }
  useEffect(() => {
    if (!back) return undefined;
    const t = setTimeout(() => setBack(false), 3500);
    return () => clearTimeout(t);
  }, [back]);
  if (online && back) {
    return (
      <div role="status" className={floating ? "above-nav fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-teal/[0.16] pb-[env(safe-area-inset-bottom)] backdrop-blur" : "border-b border-line-soft bg-teal/[0.16]"}>
        <p className="mx-auto flex min-h-[44px] max-w-page items-center gap-x-2 px-5 py-0.5 text-[13px] font-semibold text-teal-soft light:text-teal-deep sm:px-8">
          <Wifi size={16} aria-hidden="true" className="shrink-0" />
          Back online.
        </p>
      </div>
    );
  }
  if (online) return null;
  const onTrips = pathname === "/trips" || pathname.startsWith("/trips/");
  return (
    <div
      role="status"
      className={floating ? "above-nav fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-raised pb-[env(safe-area-inset-bottom)]" : "border-b border-line-soft bg-raised"}
    >
      <p className="mx-auto flex min-h-[44px] max-w-page items-center gap-x-2 px-5 py-0.5 text-[13px] font-semibold text-text-2 sm:px-8">
        <CloudOff size={16} aria-hidden="true" className="shrink-0 text-accent" />
        <span className="min-w-0">
          You're offline.{" "}
          {onTrips ? (
            "Saved trips still open."
          ) : (
            <Link to="/trips" className="inline-flex min-h-[44px] items-center text-amber-soft light:text-amber-deep underline-offset-2 hover:underline">
              Open your saved trips
            </Link>
          )}
        </span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          aria-label="Refresh"
          className="-mr-2 ml-auto inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-text hover:bg-bg/40 sm:px-3"
        >
          <RotateCw size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </p>
    </div>
  );
}
