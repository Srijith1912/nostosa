import { CalendarDays } from "lucide-react";
import SmartImage from "../SmartImage";

// The itinerary's header: a destination photo with a scrim panel holding the
// title ("5 days in Lisbon"), chips for dates and choices, and the summary.
// `chips` is a list of short strings; `children` renders under the summary
// (e.g. actions on Trip detail).
export default function ItineraryHero({ destination, title, dates, chips = [], summary, children }) {
  return (
    <section className="relative overflow-hidden rounded-[24px] min-h-[280px] sm:min-h-[320px] flex items-end bg-raised">
      <SmartImage
        query={destination}
        alt=""
        size={1200}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

      <div className="relative m-3 sm:m-4 w-full rounded-2xl bg-[#0E1222]/65 backdrop-blur-md p-4 sm:p-5 text-white">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight !text-white">{title}</h2>
        {(dates || chips.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {dates && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[13px] font-semibold">
                <CalendarDays size={14} aria-hidden="true" />
                {dates}
              </span>
            )}
            {chips.map((c) => (
              <span key={c} className="rounded-full bg-white/15 px-2.5 py-1 text-[13px] font-semibold">
                {c}
              </span>
            ))}
          </div>
        )}
        {summary && <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-white/90 max-w-[70ch]">{summary}</p>}
        {children}
      </div>
    </section>
  );
}
