import { CloudOff, RotateCcw } from "lucide-react";
import { Button } from "./ui";
import useOnline from "../utils/useOnline";
import { savedWhen } from "../utils/offline";

// A slim line under the navbar while the device has no connection
// (floating: pinned to the bottom of the screen, for pages with a hero)
export function OfflineBanner({ floating = false }) {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className={floating ? "fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-raised pb-[env(safe-area-inset-bottom)]" : "border-b border-line-soft bg-raised"}
    >
      <p className="mx-auto flex max-w-page items-center gap-2 px-5 py-2 text-[13px] font-semibold text-text-2 sm:px-8">
        <CloudOff size={16} aria-hidden="true" className="shrink-0 text-accent" />
        You're offline. Saved trips still open.
      </p>
    </div>
  );
}

// On a page showing the copy saved on this device instead of the server's
export function SavedCopyNote({ savedAt, what = "this", onRetry, className = "" }) {
  const online = useOnline();
  const when = savedWhen(savedAt);
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line-soft bg-surface px-4 py-3 ${className}`}>
      <CloudOff size={18} aria-hidden="true" className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-sm text-text-2">
        {online ? `Nostosa can't be reached right now, so ${what} is` : `${what[0].toUpperCase()}${what.slice(1)} is`} the copy saved on
        this device {when}. Changes need a connection.
      </p>
      {online && onRetry && (
        <Button variant="secondary" icon={RotateCcw} onClick={onRetry} className="shrink-0">
          Try again
        </Button>
      )}
    </div>
  );
}
