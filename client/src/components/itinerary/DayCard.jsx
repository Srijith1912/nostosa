import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import SmartImage from "../SmartImage";
import { Chip, colorForDay } from "../ui";

// DayCard (docs/DESIGN_SYSTEM.md §4): coloured day pill + theme, then activity
// rows: time · 72×56 photo · title and a short description. The header is a
// full-width button that collapses and expands the day.
export default function DayCard({ day, index, destination, defaultExpanded = true }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const bodyId = useId();
  const color = colorForDay(index);
  const count = day.activities?.length || 0;

  return (
    <article className="rounded-card bg-surface border border-line-soft overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls={bodyId}
        className="w-full flex items-center gap-3 px-4 sm:px-5 py-4 text-left hover:bg-raised/50 transition"
      >
        <Chip variant="label" color={color} className="shrink-0">
          Day {day.day ?? index + 1}
        </Chip>
        <h3 className="flex-1 min-w-0 font-display text-lg sm:text-xl font-semibold leading-tight text-text">
          {day.theme}
        </h3>
        {!expanded && (
          <span className="hidden sm:inline text-[13px] text-text-muted shrink-0">
            {count} {count === 1 ? "stop" : "stops"}
          </span>
        )}
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <ol id={bodyId} className="px-4 sm:px-5 pb-2 divide-y divide-line-soft">
          {day.activities?.map((activity, i) => (
            <li key={i} className="grid grid-cols-[64px_56px_minmax(0,1fr)] sm:grid-cols-[76px_72px_minmax(0,1fr)] gap-3 py-3.5 items-start">
              <span className="pt-0.5 text-[13px] font-medium text-text-muted break-words">{activity.time}</span>
              <SmartImage
                query={activity.imageQuery || `${activity.title} ${destination || ""}`.trim()}
                alt=""
                size={200}
                loading="lazy"
                className="w-14 h-11 sm:w-[72px] sm:h-14 rounded-[10px] object-cover bg-raised"
              />
              <div className="min-w-0">
                <p className="font-semibold text-text leading-snug">{activity.title}</p>
                {activity.description && (
                  <p className="mt-0.5 text-sm text-text-muted line-clamp-3">{activity.description}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
