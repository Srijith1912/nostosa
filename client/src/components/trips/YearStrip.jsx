import { useNavigate } from "react-router-dom";
import { CalendarPlus } from "lucide-react";
import { Chip } from "../ui";
import { formatTripDates } from "../../utils/tripOptions";
import { localDay, phaseOf, placeName, today } from "./tripData";

const BAR = { now: "bg-teal", ahead: "bg-amber", past: "bg-text-muted/50" };
const ROW = 52;

// Twelve months, from three back, with each dated trip as a short bar and its
// name. Trips that would touch go on separate rows, so a clash is easy to see.
// onDates(trip) gives a someday trip its dates.
export default function YearStrip({ trips, onDates }) {
  const navigate = useNavigate();
  const first = today();
  first.setDate(1);
  first.setMonth(first.getMonth() - 3);
  const months = Array.from({ length: 12 }, (_, i) => new Date(first.getFullYear(), first.getMonth() + i, 1));
  const end = new Date(first.getFullYear(), first.getMonth() + 12, 1);
  const at = (d) => Math.min(100, Math.max(0, ((d - first) / (end - first)) * 100));

  const dated = trips
    .filter((t) => t.startDate && localDay(t.startDate, t.duration) > first && localDay(t.startDate) < end)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  // The strip is at least 760px wide, and a name takes about 8px a letter
  const rows = [];
  const placed = dated.map((t) => {
    const left = at(localDay(t.startDate));
    const width = at(localDay(t.startDate, t.duration)) - left;
    const reach = left + Math.max(width, 1.6) + ((placeName(t.destination).length * 8 + 28) / 760) * 100;
    let row = rows.findIndex((until) => until <= left);
    if (row < 0) row = rows.push(0) - 1;
    rows[row] = reach;
    return { t, row, left, width };
  });
  const someday = trips.filter((t) => !t.startDate);

  return (
    <section aria-label="Your year" className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="relative min-w-[760px] [container-type:inline-size]">
          <div className="grid grid-cols-12 border-b border-line pb-2 text-[13px] text-text-muted">
            {months.map((m) => (
              <span key={m.toISOString()} className={m.getMonth() === 0 ? "font-semibold text-text-2" : ""}>
                {m.toLocaleDateString(undefined, { month: "short" })}
                {m.getMonth() === 0 ? ` ${m.getFullYear()}` : ""}
              </span>
            ))}
          </div>
          <div className="relative mt-3" style={{ height: Math.max(1, rows.length) * ROW }}>
            <div aria-hidden="true" className="absolute inset-y-[-12px] grid w-full grid-cols-12">
              {months.map((m) => <span key={m.toISOString()} className="border-l border-line/50" />)}
            </div>
            <span aria-hidden="true" title="Today" className="absolute inset-y-[-12px] w-0.5 rounded bg-accent" style={{ left: `${at(today())}%` }}>
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-accent" />
            </span>
            {placed.length === 0 && <p className="absolute inset-0 flex items-center text-sm text-text-muted">No dated trips in these months.</p>}
            {placed.map(({ t, row, left, width }) => (
              <button
                key={t._id}
                type="button"
                onClick={() => navigate(`/trips/${t._id}`)}
                aria-label={`${t.title}, ${formatTripDates(t.startDate, t.duration)}`}
                title={`${t.title}, ${formatTripDates(t.startDate, t.duration)}`}
                className="group/bar absolute flex h-11 items-center gap-2 whitespace-nowrap rounded-full pr-2 text-[13px] font-semibold text-text-2 hover:text-text"
                style={{ top: row * ROW, left: `${left}%` }}
              >
                <span aria-hidden="true" className={`h-4 rounded-full transition group-hover/bar:brightness-110 ${BAR[phaseOf(t)]}`} style={{ width: `max(${width}cqw, 12px)` }} />
                {placeName(t.destination)}
              </button>
            ))}
          </div>
        </div>
      </div>
      {someday.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <span className="mr-1 text-[13px] font-semibold text-text-2">Someday</span>
          {someday.map((t) => (
            <Chip key={t._id} variant="filter" icon={CalendarPlus} onClick={() => onDates(t)} aria-label={`Pick dates for ${t.title}`}>
              {placeName(t.destination)}
            </Chip>
          ))}
        </div>
      )}
    </section>
  );
}
