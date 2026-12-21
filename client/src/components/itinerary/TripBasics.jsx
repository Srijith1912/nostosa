import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { ConfirmDialog, DatePicker } from "../ui";
import { formatTripDates } from "../../utils/tripOptions";

export const MAX_DAYS = 30; // as in the planner

// The trip's first day and length, at the top of the itinerary editor.
// start is "YYYY-MM-DD" or "" (no dates: the trip is under Someday).
// days is how many days the itinerary has; onDays(n) adds empty days at the
// end or takes days off the end.
export default function TripBasics({ start, onStart, days, lastDay, onDays }) {
  const [asking, setAsking] = useState(false);
  const stops = lastDay?.activities?.length || 0;

  const fewer = () => {
    if (days <= 1) return;
    if (stops > 0) setAsking(true);
    else onDays(days - 1);
  };

  return (
    <section aria-labelledby="trip-basics-title" className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <h3 id="trip-basics-title" className="font-display text-lg font-semibold">Dates and length</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <label htmlFor="edit-start" className="mb-1.5 block text-[13px] font-semibold text-text-2">First day</label>
          <DatePicker id="edit-start" value={start} onChange={onStart} placeholder="No dates yet" dialogLabel="Choose the first day" />
        </div>
        <div>
          <span id="edit-days-label" className="mb-1.5 block text-[13px] font-semibold text-text-2">Days</span>
          <div role="group" aria-labelledby="edit-days-label" className="flex h-[52px] items-center gap-1 rounded-field border border-line bg-bg p-1">
            <button
              type="button"
              aria-label="One day fewer"
              onClick={fewer}
              disabled={days <= 1}
              className="grid h-11 w-11 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text disabled:opacity-30 disabled:pointer-events-none"
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <output aria-live="polite" className="min-w-[3.5rem] text-center font-display text-lg font-semibold">{days}</output>
            <button
              type="button"
              aria-label="One day more"
              onClick={() => onDays(days + 1)}
              disabled={days >= MAX_DAYS}
              className="grid h-11 w-11 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text disabled:opacity-30 disabled:pointer-events-none"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm text-text-2">
        {start ? formatTripDates(start, days) : "No dates: it stays under Someday in My trips."}
        {" "}A new day is added empty at the end; taking one off removes the last day.
      </p>
      {asking && (
        <ConfirmDialog
          title={`Remove day ${days}?`}
          body={`It has ${stops} ${stops === 1 ? "stop" : "stops"} planned. They go with it when you save.`}
          confirmLabel={`Remove day ${days}`}
          cancelLabel="Keep it"
          onConfirm={() => onDays(days - 1)}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  );
}
