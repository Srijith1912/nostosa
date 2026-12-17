import { useRef, useState } from "react";
import { Copy, Mail, MessageCircle, Send } from "lucide-react";
import { Button } from "../ui";
import { setTripSharing } from "../../services/tripService";
import QrCode from "./QrCode";

// Phones and tablets get their own share sheet. Computers don't: Windows opens
// a share window with almost nothing in it, so they get direct links and a QR
// code instead. A touch laptop still counts as a computer (its main pointer is
// the mouse).
const hasShareSheet = () =>
  typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

// lucide has no brand icons, and its "X" is a close button
const XLogo = ({ size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size - 2} height={size - 2} fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const sendLinks = (url, text) => {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    { label: "WhatsApp", icon: MessageCircle, href: `https://wa.me/?text=${t}%0A${u}` },
    { label: "Gmail", icon: Mail, href: `https://mail.google.com/mail/?view=cm&fs=1&su=${t}&body=${u}` },
    { label: "X", icon: XLogo, href: `https://x.com/intent/post?text=${t}&url=${u}` },
  ];
};

// The public link for a saved trip: a switch turns "anyone with the link can
// view" on or off (off kills the old link), then Copy link and ways to send it.
// The page the link opens is read-only and leaves the notes out.
export default function ShareCard({ tripId, shareId, title, onProfile, onChange }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);
  const on = Boolean(shareId);
  const url = on ? `${window.location.origin}/t/${shareId}` : "";
  const text = title ? `${title}, a trip on Nostosa` : "A trip on Nostosa";
  const shareSheet = hasShareSheet();

  const toggle = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { shareId: next, showOnProfile } = await setTripSharing(tripId, !on);
      onChange(next || null, showOnProfile);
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

  const send = () => navigator.share({ title: text, url }).catch(() => {});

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
          <span className="block text-[13px] text-text-muted">
            Read-only. Your notes stay private.{on && onProfile && " It's on your profile too, and turning this off takes it down there."}
          </span>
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
            {shareSheet && (
              <Button variant="secondary" icon={Send} onClick={send} className="flex-1">
                Send…
              </Button>
            )}
          </div>

          {!shareSheet && (
            <div className="pt-2 flex items-center gap-4">
              <QrCode value={url} label="QR code for the share link" className="w-28 h-28 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-text-muted">Scan with a phone, or send with</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sendLinks(url, text).map((l) => (
                    <Button
                      key={l.label}
                      as="a"
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="secondary"
                      icon={l.icon}
                      iconOnly
                      title={l.label}
                      aria-label={`Send with ${l.label} (opens a new tab)`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <p role="status" className="mt-2 text-[13px] text-text-muted empty:hidden">
        {message}
      </p>
    </div>
  );
}
