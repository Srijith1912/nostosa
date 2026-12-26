import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "../ui";
import { makePackingList } from "../../services/tripService";
import { errorText } from "../../services/serverStatus";

// For a trip with no packing list (older trips, or one the AI chat dropped it
// from): the AI makes one from the plan, the place and the season.
// onMade(trip): the trip as saved with its new list.
export default function MakePackingList({ tripId, onMade }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const make = async () => {
    setBusy(true);
    setError("");
    try {
      const d = await makePackingList(tripId);
      onMade(d.trip);
    } catch (err) {
      if (err.response?.status === 409 && err.response.data?.trip) onMade(err.response.data.trip);
      else setError(errorText(err, "Couldn't make the packing list. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-card border border-dashed border-line bg-surface p-5 sm:flex-row sm:items-center">
      <Sparkles size={22} aria-hidden="true" className="shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text">This trip has no packing list yet</p>
        <p className="mt-0.5 text-sm text-text-2">Make one from the plan, the place and the time of year. You can add and remove items after.</p>
        {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
      </div>
      <Button icon={busy ? Loader2 : Sparkles} disabled={busy} onClick={make} className={`shrink-0 ${busy ? "[&>svg]:animate-spin" : ""}`}>
        {busy ? "Making it…" : "Make a packing list"}
      </Button>
    </div>
  );
}
