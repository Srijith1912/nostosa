import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SmartImage from "../SmartImage";
import { CompassMark } from "../ui";
import { formatTripDates } from "../../utils/tripOptions";

const tripLine = (trip) =>
  [trip.duration && `${trip.duration} ${Number(trip.duration) === 1 ? "day" : "days"}`, formatTripDates(trip.startDate, trip.duration)]
    .filter(Boolean)
    .join(", ");

// A trip attached to a post, drawn like a link preview: photo, title, length.
// In the feed it opens the trip's read-only page (/t/:shareId). With
// link={false} it's just the picture of it (the post form).
export default function TripPreview({ trip, link = true, className = "" }) {
  const look = `flex items-stretch rounded-field border border-line bg-bg overflow-hidden text-left ${className}`;
  const inside = (
    <>
      <span className="relative w-24 sm:w-32 shrink-0 overflow-hidden bg-raised">
        <SmartImage
          query={trip.destination}
          alt=""
          size={400}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover/trip:scale-[1.05]"
        />
      </span>
      <span className="min-w-0 flex-1 px-3.5 py-3">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-teal-soft light:text-teal-deep">
          <CompassMark className="w-4 h-4" />
          Trip plan
        </span>
        <span className="mt-0.5 block font-display text-base font-semibold leading-snug text-text line-clamp-2">{trip.title}</span>
        <span className="mt-0.5 block truncate text-[13px] text-text-muted">{tripLine(trip)}</span>
      </span>
      {link && <ArrowRight size={18} aria-hidden="true" className="self-center shrink-0 mr-3.5 text-text-muted" />}
    </>
  );
  return link ? (
    <Link to={`/t/${trip.shareId}`} aria-label={`See the trip plan: ${trip.title}`} className={`group/trip transition hover:bg-raised ${look}`}>
      {inside}
    </Link>
  ) : (
    <div className={look}>{inside}</div>
  );
}
