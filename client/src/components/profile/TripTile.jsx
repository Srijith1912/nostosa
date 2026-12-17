import { Link } from "react-router-dom";
import SmartImage from "../SmartImage";
import { Chip } from "../ui";
import { count, dayMonth, daysUntil, tripEnd, tripMonth } from "./profileData";

function ShowSwitch({ trip, onToggle }) {
  const on = trip.showOnProfile;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Show ${trip.title} on your profile`}
      onClick={() => onToggle(trip)}
      className="group/sw mt-1 flex min-h-[44px] w-full items-center gap-3 text-left"
    >
      <span aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-teal" : "bg-line"}`}>
        <span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-[#FFFFFF] shadow transition-transform ${on ? "translate-x-4" : ""}`} />
      </span>
      <span className="text-[13px] font-semibold text-text-2 group-hover/sw:text-text">
        {!on ? "Not on your profile" : trip.phase === "ahead" ? `Shows after ${dayMonth(tripEnd(trip))}, once it's over` : "On your profile"}
      </span>
    </button>
  );
}

// A saved trip. On your own profile it has the "show on profile" switch, which
// calls onToggle(trip).
export default function TripTile({ trip, own, onToggle }) {
  const days = trip.phase === "ahead" ? daysUntil(trip) : null;
  return (
    <div>
      <Link
        to={own ? `/trips/${trip._id}` : `/t/${trip.shareId}`}
        className="group/trip relative block aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-raised text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <SmartImage query={trip.destination} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/trip:scale-[1.05]" />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0D1020]/85 to-transparent" />
        {days !== null && (
          <span className="absolute left-3.5 top-3.5">
            <Chip variant="label" color="amber">{days > 0 ? `In ${count(days, "day")}` : "Happening now"}</Chip>
          </span>
        )}
        <span className="absolute inset-x-4 bottom-3.5 text-[#FFFFFF]">
          <span className="line-clamp-2 font-display text-lg font-semibold leading-snug">{trip.title}</span>
          <span className="block text-[13px]">{tripMonth(trip)}, {count(trip.duration, "day")}</span>
        </span>
      </Link>
      {own && <ShowSwitch trip={trip} onToggle={onToggle} />}
    </div>
  );
}
