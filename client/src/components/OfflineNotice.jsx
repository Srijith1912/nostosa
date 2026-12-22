import { Link, useLocation } from "react-router-dom";
import { CloudOff } from "lucide-react";
import useOnline from "../utils/useOnline";

// A slim line under the navbar while the device has no connection, with a way
// to the trips saved on this device from any other page.
// (floating: pinned to the bottom of the screen, for pages with a hero)
export function OfflineBanner({ floating = false }) {
  const online = useOnline();
  const { pathname } = useLocation();
  if (online) return null;
  const onTrips = pathname === "/trips" || pathname.startsWith("/trips/");
  return (
    <div
      role="status"
      className={floating ? "fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-raised pb-[env(safe-area-inset-bottom)]" : "border-b border-line-soft bg-raised"}
    >
      <p className="mx-auto flex min-h-[44px] max-w-page flex-wrap items-center gap-x-2 px-5 py-1.5 text-[13px] font-semibold text-text-2 sm:px-8">
        <CloudOff size={16} aria-hidden="true" className="shrink-0 text-accent" />
        <span>You're offline.</span>
        {onTrips ? (
          <span>Saved trips still open.</span>
        ) : (
          <Link to="/trips" className="inline-flex min-h-[44px] items-center text-amber-soft light:text-amber-deep underline-offset-2 hover:underline">
            Open your saved trips
          </Link>
        )}
      </p>
    </div>
  );
}
