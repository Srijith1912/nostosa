import { useEffect } from "react";
import { RefreshCw, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "./ui";

const CHECK_EVERY = 60 * 60 * 1000; // an installed app can stay open for days

// The service worker keeps the app's files for offline use. When a new
// version is deployed it waits; this asks before switching, so nothing being
// typed is lost to a surprise reload.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => {});
      }, CHECK_EVERY);
    },
  });

  // Escape means "later"
  useEffect(() => {
    if (!needRefresh) return undefined;
    const onKey = (e) => e.key === "Escape" && setNeedRefresh(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [needRefresh, setNeedRefresh]);

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="above-nav fixed inset-x-3 bottom-4 z-[70] mx-auto max-w-md rounded-2xl border border-line bg-raised text-text shadow-float sm:bottom-6"
    >
      <div className="flex items-center gap-3 py-2 pl-4 pr-1.5">
        <RefreshCw size={18} aria-hidden="true" className="shrink-0 text-accent" />
        <p className="min-w-0 flex-1 py-1.5 text-sm font-semibold">A new version of Nostosa is ready.</p>
        <Button onClick={() => updateServiceWorker(true)} className="shrink-0 !px-4">
          Reload
        </Button>
        <button
          type="button"
          aria-label="Not now"
          onClick={() => setNeedRefresh(false)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-2 hover:bg-bg/40 hover:text-text"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
