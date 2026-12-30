import { useId, useState } from "react";
import { Car, ChevronDown, ChevronRight, Footprints, Lightbulb } from "lucide-react";
import SmartImage from "../SmartImage";
import { Chip, colorForDay } from "../ui";
import { PlaceLine, StillLoading } from "./PlaceInfo";
import { tipKey } from "./useStopTips";
import { dayLabel, placeLabel, stopDay } from "../../utils/places";
import { dayWalkText, legText } from "../../utils/routes";

// DayCard (docs/DESIGN_SYSTEM.md §4): coloured day pill + theme, then activity
// rows: time · 72×56 photo · title, the place line and the walk. With
// onOpenPlace (a saved trip) every row opens its card, which has the plan's
// words; without it (the Planner) one line of the words shows and a tap
// opens them. On phones the
// time sits above the title, so titles get the width. The header is a
// full-width button that collapses and expands the day.
//
// Place info (optional, saved trips): places = { [place]: info } from
// usePlaceInfo, startDate for the day's date, and onOpenPlace(stop) to open
// the place card. A stop with info gets one quiet line and opens the card.
// route (optional): this day's walking route from useDayRoutes, for the walk
// between stops that follow each other and the day's total.
// photos={false} leaves out the pictures (the offline view, where they can't load).
// tips (optional): { [tipKey]: { tip, ask } } from useStopTips, one line for a
// stop with no place info; its card shows it whole.
// checking (optional): place info is still being looked up (usePlaceInfo's
// loading), and tipsWaiting a Set of tipKeys still being made: those stops say so.
export default function DayCard({ day, index, destination, defaultExpanded = true, places, startDate, onOpenPlace, route, photos = true, tips, checking = false, tipsWaiting }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [opened, setOpened] = useState(() => new Set()); // descriptions tapped open
  const bodyId = useId();
  const color = colorForDay(index);
  const count = day.activities?.length || 0;
  const iso = stopDay(startDate, index);
  // The walk after an activity, when the next activity is the next stop
  const legAfter = {};
  route?.stops.forEach((stop, k) => {
    const next = route.stops[k + 1];
    if (next && next.index === stop.index + 1 && route.legs[k]) legAfter[stop.index] = route.legs[k];
  });
  const walk = dayWalkText(route);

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
        <span className="flex-1 min-w-0">
          <span role="heading" aria-level={3} className="block font-display text-lg sm:text-xl font-semibold leading-tight text-text">
            {day.theme}
          </span>
          {(iso || !expanded || walk) && (
            <span className="block mt-0.5 text-[13px] text-text-muted">
              {[iso && dayLabel(iso), !expanded && `${count} ${count === 1 ? "stop" : "stops"}`, walk].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <ol id={bodyId} className="px-4 sm:px-5 pb-2 divide-y divide-line-soft">
          {day.activities?.map((activity, i) => {
            const label = placeLabel(activity);
            const info = places?.[label] || null;
            // On a saved trip every stop opens its card, where its words are
            const sheet = Boolean(onOpenPlace);
            const tip = !info && activity.title ? tips?.[tipKey(index, activity.title)] || null : null;
            // Not heard about yet: its place is still being looked up, or its tip made
            const lookingUp = checking && label && places && !(label in places);
            const tipComing = !info && !tip && !lookingUp && activity.title && tipsWaiting?.has(tipKey(index, activity.title));
            const body = (
              <>
                <span className="hidden sm:block pt-0.5 text-[13px] font-medium text-text-muted break-words">{activity.time}</span>
                {photos && (
                  <SmartImage
                    query={activity.imageQuery || `${activity.title} ${destination || ""}`.trim()}
                    alt=""
                    size={200}
                    loading="lazy"
                    className="w-14 h-11 sm:w-[72px] sm:h-14 rounded-[10px] object-cover bg-raised"
                  />
                )}
                <span className="block min-w-0">
                  {activity.time && <span className="sm:hidden block text-[12px] font-medium text-text-muted">{activity.time}</span>}
                  <span className="block font-semibold text-text leading-snug">{activity.title}</span>
                  {activity.description && !sheet && (
                    <button
                      type="button"
                      aria-expanded={opened.has(i)}
                      onClick={() => setOpened((s) => {
                        const next = new Set(s);
                        if (!next.delete(i)) next.add(i);
                        return next;
                      })}
                      className={`mt-0.5 w-full text-left text-sm text-text-muted hover:text-text-2 ${opened.has(i) ? "block" : "line-clamp-1"}`}
                    >
                      {activity.description}
                    </button>
                  )}
                  <PlaceLine info={info} iso={iso} />
                  {lookingUp && <StillLoading>Checking hours…</StillLoading>}
                  {tipComing && <StillLoading>Finding a tip…</StillLoading>}
                  {tip && (
                    <span className="mt-0.5 line-clamp-1 text-[13px] text-text-muted">
                      <Lightbulb size={13} aria-hidden="true" className="mr-1 inline -mt-0.5 text-amber-soft light:text-amber-deep" />
                      {tip.tip}
                    </span>
                  )}
                </span>
              </>
            );
            const grid = photos
              ? "grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[76px_72px_minmax(0,1fr)] gap-3 py-3.5 items-start"
              : "grid grid-cols-1 sm:grid-cols-[76px_minmax(0,1fr)] gap-3 py-3.5 items-start";
            return (
              <li key={i}>
                {sheet ? (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => onOpenPlace({ activity, info, dayIndex: index, iso, tip })}
                    className={`${grid} relative w-full text-left rounded-xl -mx-2 px-2 pr-8 sm:pr-10 hover:bg-raised/50 transition`}
                  >
                    {body}
                    <ChevronRight size={18} aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted" />
                  </button>
                ) : (
                  <div className={grid}>{body}</div>
                )}
                {legAfter[i] && <Leg leg={legAfter[i]} estimated={route.estimated} />}
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}

// The walk to the next stop, between two rows
function Leg({ leg, estimated }) {
  const Icon = leg.duration > 45 * 60 ? Car : Footprints;
  return (
    <p className="grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[76px_minmax(0,1fr)] gap-3 -mt-1.5 pb-2.5 text-[12px] text-text-muted">
      <span aria-hidden="true" className="justify-self-center w-px h-4 bg-line" />
      <span className="inline-flex items-center gap-1.5">
        <Icon size={13} aria-hidden="true" className="shrink-0" />
        {legText(leg, estimated)}
      </span>
    </p>
  );
}
