import { colorForDay, labelClasses } from "../ui";

// The compact "Timeline" view of an itinerary: one vertical line, a coloured
// dot per day, and each stop as time + title + description. No photos.
export default function ItineraryTimeline({ days = [] }) {
  return (
    <ol className="relative pl-8 sm:pl-10">
      <span aria-hidden="true" className="absolute left-[11px] sm:left-[15px] top-2 bottom-2 w-0.5 bg-line" />
      {days.map((day, index) => {
        const c = labelClasses(colorForDay(index));
        return (
          <li key={day.day ?? index} className="relative pb-7 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute -left-8 sm:-left-10 top-0.5 w-6 h-6 sm:w-8 sm:h-8 rounded-full ring-4 ring-bg flex items-center justify-center text-xs font-bold ${c.solid}`}
            >
              {day.day ?? index + 1}
            </span>
            <h3 className="font-display text-lg font-semibold leading-tight text-text">
              <span className={c.text}>Day {day.day ?? index + 1}</span> · {day.theme}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {day.activities?.map((activity, i) => (
                <li key={i} className="grid grid-cols-[72px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)] gap-3">
                  <span className="text-[13px] font-semibold text-text-muted">{activity.time}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text">{activity.title}</p>
                    {activity.description && <p className="text-[13px] text-text-muted">{activity.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
