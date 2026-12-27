import { useId, useState } from "react";
import { BellOff, EyeOff, UserX } from "lucide-react";
import { Button, Dialog } from "../ui";
import { announceBlock, blockUser } from "../../services/safetyService";
import { errorText } from "../../services/serverStatus";
import ReportDialog from "./ReportDialog";

// "Block @maya.iyer?": what it does, "Also report", Block. person: { id, name, username }
// onBlocked() after it's done. Everything of theirs on the page goes at once
// (the nostosa:blocked event).
export default function BlockDialog({ person, onBlocked, onClose }) {
  const titleId = useId();
  const [alsoReport, setAlsoReport] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const handle = person.username ? `@${person.username}` : person.name || "them";

  const block = async () => {
    setBusy(true);
    setError("");
    try {
      await blockUser(person.id);
      announceBlock(person.id);
      onBlocked?.();
      if (alsoReport) setReporting(true);
      else onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't block them. Try again."));
      setBusy(false);
    }
  };

  if (reporting) return <ReportDialog target={{ kind: "user", id: person.id }} who={handle} onClose={onClose} />;
  const line = (Icon, text) => (
    <li className="flex gap-3">
      <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
      <span>{text}</span>
    </li>
  );
  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <div className="p-5 sm:p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Block {handle}?</h2>
        <ul className="mt-3 space-y-3 text-sm leading-relaxed text-text-2">
          {line(EyeOff, "You won't see their posts, comments or chat messages, and they won't see yours.")}
          {line(UserX, "You stop following each other. They can't follow you, invite you to a group or join yours.")}
          {line(BellOff, "They aren't told. You can unblock them in Settings.")}
        </ul>
        <label className="mt-4 flex min-h-[48px] cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={alsoReport} onChange={(e) => setAlsoReport(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--accent))]" />
          Also report {handle}
        </label>
        {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button className="!bg-coral !text-coral-ink" disabled={busy} onClick={block}>{busy ? "Blocking…" : "Block"}</Button>
        </div>
      </div>
    </Dialog>
  );
}
