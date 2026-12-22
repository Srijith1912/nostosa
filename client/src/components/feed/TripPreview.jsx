import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import SmartImage from "../SmartImage";
import { formatTripDates } from "../../utils/tripOptions";

const tripLine = (trip) =>
  [trip.duration && `${trip.duration} ${Number(trip.duration) === 1 ? "day" : "days"}`, formatTripDates(trip.startDate, trip.duration)]
    .filter(Boolean)
    .join(", ");

// A trip attached to a post, as a small card: a photo, "Trip", the title and
// its length. In the feed it opens the trip's read-only page (/t/:shareId).
// With link={false} it's just the picture of it (the post form).
export default function TripPreview({ trip, link = true, className = "" }) {
  const look = `flex items-center gap-3 rounded-[14px] border border-line p-2 text-left ${className}`;
  const inside = (
    <>
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[10px] bg-raised">
        <SmartImage query={trip.destination} alt="" size={200} className="absolute inset-0 h-full w-full object-cover" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[11px] font-bold uppercase tracking-[0.04em] text-amber-soft light:text-amber-deep">Trip</span>
        <span className="mt-0.5 block truncate text-sm font-bold text-text">{trip.title}</span>
        <span className="mt-0.5 block truncate text-xs text-text-muted">{[tripLine(trip), link && "open the plan"].filter(Boolean).join(" · ")}</span>
      </span>
      {link && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" />}
    </>
  );
  return link ? (
    <Link to={`/t/${trip.shareId}`} aria-label={`See the trip plan: ${trip.title}`} className={`transition hover:bg-raised ${look}`}>
      {inside}
    </Link>
  ) : (
    <div className={look}>{inside}</div>
  );
}
