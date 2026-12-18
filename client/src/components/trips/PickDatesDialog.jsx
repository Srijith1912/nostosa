import { useState } from "react";
import { Button, DatePicker, Dialog } from "../ui";
import { formatTripDates } from "../../utils/tripOptions";
import { plural, toISO, today } from "./tripData";

// Give a someday trip its dates. onSave("2027-03-14") throws if it fails.
export default function PickDatesDialog({ trip, onSave, onClose }) {
  const [start, setStart] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!start || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSave(start);
      onClose();
    } catch {
      setError("Couldn't save the dates. Try again.");
      setSaving(false);
    }
  };

  return (
    <Dialog label={`Pick dates for ${trip.title}`} onClose={onClose} className="max-w-md p-5 sm:p-6">
      <h2 className="pr-12 font-display text-xl font-semibold">When are you going?</h2>
      <p className="mt-1 text-sm text-text-2">
        {trip.title} is {plural(trip.duration, "day")} long. Pick the first day; it moves to Upcoming.
      </p>
      <label htmlFor="trip-start" className="mt-5 block text-[13px] font-semibold text-text-2">First day</label>
      <DatePicker id="trip-start" value={start} onChange={setStart} min={toISO(today())} dialogLabel="Choose the first day" className="mt-1.5" />
      {start && <p className="mt-2 text-sm text-text-2">{formatTripDates(start, trip.duration)}</p>}
      {error && <p role="alert" className="mt-3 text-[13px] text-coral-soft light:text-coral-deep">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={!start || saving}>{saving ? "Saving…" : "Save dates"}</Button>
      </div>
    </Dialog>
  );
}
