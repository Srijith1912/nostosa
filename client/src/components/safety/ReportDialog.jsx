import { useId, useState } from "react";
import { Button, Dialog } from "../ui";
import { report } from "../../services/safetyService";
import { errorText } from "../../services/serverStatus";
import { REASONS, whatOf } from "./reasons";

// "Report this post / comment / account / message / group": a reason, an
// optional note, Send. The person reported isn't told who sent it.
// target: { kind, id, parent? } · who: their name or @username, for the line
// onSent({ hidden }) after it's sent.
export default function ReportDialog({ target, who, onSent, onClose }) {
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const what = whatOf(target.kind);

  const send = async (e) => {
    e.preventDefault();
    if (!reason || busy) return;
    setBusy(true);
    setError("");
    try {
      const d = await report({ ...target, reason, note: note.trim() });
      onSent?.(d);
      onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't send the report. Try again."));
      setBusy(false);
    }
  };

  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <form onSubmit={send} className="p-5 sm:p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Report this {what}</h2>
        <p className="mt-1 text-sm text-text-2">What's wrong with it?{who ? ` ${who} isn't told who reported it.` : ""}</p>
        <fieldset className="mt-3">
          <legend className="sr-only">Reason</legend>
          {REASONS.map(([id, label]) => (
            <label key={id} className="flex min-h-[48px] cursor-pointer items-center gap-3 border-b border-line-soft text-[15px]">
              <input
                type="radio"
                name="report-reason"
                value={id}
                checked={reason === id}
                onChange={() => setReason(id)}
                className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label htmlFor={`${titleId}-note`} className="mt-4 block text-[13px] font-semibold text-text-2">Anything to add? <span className="font-normal text-text-muted">(optional)</span></label>
        <textarea
          id={`${titleId}-note`}
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What happened"
          className="mt-1.5 w-full resize-none rounded-field border border-line bg-bg px-3.5 py-2.5 text-[15px] text-text placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
        {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!reason || busy}>{busy ? "Sending…" : "Send report"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
