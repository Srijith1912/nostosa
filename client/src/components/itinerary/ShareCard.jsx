import { useRef, useState } from "react";
import { Copy, Send } from "lucide-react";
import { Button } from "../ui";
import { setTripSharing } from "../../services/tripService";

// The public link for a saved trip: a switch turns "anyone with the link can
// view" on or off (off kills the old link), then Copy link / the phone's share
// sheet. The page the link opens is read-only and leaves the notes out.
export default function ShareCard({ tripId, shareId, onChange }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);
  const on = Boolean(shareId);
  const url = on ? `${window.location.origin}/t/${shareId}` : "";
  const canSend = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const toggle = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { shareId: next } = await setTripSharing(tripId, !on);
      onChange(next || null);
      setMessage(next ? "Sharing is on. Anyone with the link can view this trip." : "Sharing is off. The old link no longer works.");
    } catch {
      setMessage("Couldn't change sharing. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch {
      inputRef.current?.select();
      setMessage("Copy the selected link.");
    }
  };

  const send = () => navigator.share({ url }).catch(() => {});

  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        disabled={busy}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left disabled:opacity-60"
      >
        <span>
          <span className="block text-sm font-semibold text-text">Anyone with the link can view</span>
          <span className="block text-[13px] text-text-muted">Read-only. Your notes stay private.</span>
        </span>
        <span
          aria-hidden="true"
          className={`relative shrink-0 h-7 w-12 rounded-full border transition-colors ${
            on ? "bg-teal border-teal" : "bg-raised border-line"
          }`}
        >
          <span
            className={`absolute top-1/2 -translate-y-1/2 h-5 w-5 rounded-full shadow transition-all ${
              on ? "left-[22px] bg-white" : "left-[3px] bg-text-muted"
            }`}
          />
        </span>
      </button>

      {on && (
        <div className="mt-3 space-y-2">
          <label htmlFor="share-link" className="sr-only">
            Share link
          </label>
          <input
            id="share-link"
            ref={inputRef}
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="w-full h-11 rounded-field bg-bg border border-line px-3 text-[13px] text-text-2 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Copy} onClick={copy} className="flex-1">
              Copy link
            </Button>
            {canSend && (
              <Button variant="secondary" icon={Send} onClick={send} className="flex-1">
                Send…
              </Button>
            )}
          </div>
        </div>
      )}

      <p role="status" className="mt-2 text-[13px] text-text-muted empty:hidden">
        {message}
      </p>
    </div>
  );
}
