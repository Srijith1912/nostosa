import { useId, useLayoutEffect, useRef } from "react";
import { NotebookPen } from "lucide-react";

// Matches the server's cap (Trip.notes)
const NOTES_MAX = 5000;

// The traveller's own notes for a trip: a plain text box that grows with its
// text. The parent owns the value and decides where it's kept (`status` is a
// short line under the box, e.g. "Saved with the trip when you save it").
// readOnly: shown but not editable (the offline copy of a trip).
export default function TripNotes({ value, onChange, status, readOnly = false }) {
  const id = useId();
  const ref = useRef(null);

  // Grow to fit the text (min 8 lines), so the box never shows a scrollbar
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);

  return (
    <section className="rounded-card bg-surface border border-line-soft p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-text">
        <NotebookPen size={18} aria-hidden="true" className="text-violet-soft light:text-violet-deep" />
        <label htmlFor={id}>Notes</label>
      </h3>
      <p className="mt-1 text-[13px] text-text-muted">
        Bookings, addresses, reminders, anything you want to keep with this trip.
      </p>
      <textarea
        id={id}
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, NOTES_MAX))}
        rows={8}
        readOnly={readOnly}
        maxLength={NOTES_MAX}
        placeholder={"e.g. Hotel check-in after 3pm\nBook the Sintra train the day before"}
        className="mt-4 w-full min-h-[200px] resize-none overflow-hidden rounded-field bg-bg border border-line px-4 py-3 text-sm leading-relaxed text-text placeholder:text-text-muted transition focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-text-muted">
        <span role="status">{status}</span>
        <span>
          {value.length.toLocaleString()} / {NOTES_MAX.toLocaleString()}
        </span>
      </div>
    </section>
  );
}
