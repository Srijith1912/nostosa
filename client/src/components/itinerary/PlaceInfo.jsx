import { useId } from "react";
import { Link } from "react-router-dom";
import {
  Accessibility,
  BadgeCheck,
  ChevronDown,
  CircleHelp,
  Clock,
  ExternalLink,
  Globe,
  Lightbulb,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
  Ticket,
  TriangleAlert,
} from "lucide-react";
import SmartImage from "../SmartImage";
import { Button, Dialog, labelClasses } from "../ui";
import { closedText, dayLabel, hoursOn, placeSummary, shortAbout, siteName } from "../../utils/places";

// Place info on a trip (docs/DESIGN_SYSTEM.md §6.3, layout A from the
// Dec 21 mockups): one quiet line under each stop, a place card that opens
// from it, and a "check before you go" card only when something is wrong.

const teal = labelClasses("teal");
const amber = labelClasses("amber");

const Source = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:no-underline">
    {children}
  </a>
);

// The line under a stop: the check, then the hours on that day and the entry
// fee, and an amber note when it's closed another day that week. An amber
// chip instead when it's closed on the planned day; nothing when we know nothing.
export function PlaceLine({ info, iso }) {
  if (!info) return null;
  const { closed, hours, fee, warn } = placeSummary(info, iso);
  if (closed) {
    return (
      <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${amber.tint}`}>
        <TriangleAlert size={14} aria-hidden="true" />
        {closed}
      </span>
    );
  }
  return (
    <span className="mt-1.5 block text-[13px] leading-snug text-text-muted">
      {info.status === "verified" ? (
        <BadgeCheck size={15} aria-label="Verified." className={`inline align-[-3px] mr-1.5 ${teal.text}`} />
      ) : hours === "Hours not confirmed" ? (
        <CircleHelp size={15} aria-hidden="true" className="inline align-[-3px] mr-1.5" />
      ) : null}
      {[hours, fee].filter(Boolean).join(" · ")}
      {warn && (
        <span className={`whitespace-nowrap font-semibold ${amber.text}`}>
          {" · "}
          <TriangleAlert size={13} aria-hidden="true" className="inline align-[-2px] mr-1" />
          {warn}
        </span>
      )}
    </span>
  );
}

// Above the days while place info, walks or tips are still coming in:
// "Still checking opening hours, walks and tips…". Nothing once all are in.
export function StillChecking({ places = false, walks = false, tips = false }) {
  const parts = [places && "opening hours", walks && "walks", tips && "tips"].filter(Boolean);
  if (!parts.length) return null;
  const what = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return (
    <p role="status" className="inline-flex items-center gap-2 rounded-full border border-line-soft bg-surface px-3.5 py-2 text-[13px] text-text-2">
      <Loader2 size={15} aria-hidden="true" className="shrink-0 animate-spin text-accent" />
      Still checking {what}…
    </p>
  );
}

// While a stop's place info or tip is still on its way: a small spinner and
// a word, so it's clear more is coming.
export function StillLoading({ children }) {
  return (
    <span role="status" className="mt-1.5 flex items-center gap-1.5 text-[13px] leading-snug text-text-muted">
      <Loader2 size={13} aria-hidden="true" className="shrink-0 animate-spin" />
      {children}
    </span>
  );
}

// "Show what's wrong first": stops planned on a day their place is closed.
// issues: from closedStops() · onOpen(issue) · onAskAi(issue), optional
export function BeforeYouGo({ issues, checked, total, onOpen, onAskAi }) {
  if (issues.length === 0) return null;
  const titleId = `check-${issues.length}`;
  return (
    <section aria-labelledby={titleId} className="rounded-card bg-surface border border-line-soft px-4 sm:px-5 py-4">
      <h3 id={titleId} className="flex items-center gap-2.5 font-display text-lg font-semibold text-text">
        <span className={`inline-flex w-8 h-8 shrink-0 items-center justify-center rounded-full ${amber.tint}`}>
          <TriangleAlert size={16} aria-hidden="true" />
        </span>
        {issues.length === 1 ? "1 thing to check before you go" : `${issues.length} things to check before you go`}
      </h3>
      <ul className="mt-2 divide-y divide-line-soft">
        {issues.map((issue) => (
          <li key={issue.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
            <button
              type="button"
              onClick={() => onOpen(issue)}
              className="flex-1 min-w-[200px] min-h-[44px] text-left text-sm text-text-2 hover:text-text"
            >
              <span className="font-semibold text-text">{issue.info.name}</span>{" "}
              is {closedText(hoursOn(issue.info, issue.iso), issue.iso).replace(/^./, (c) => c.toLowerCase())} ·{" "}
              <span className="whitespace-nowrap">
                Day {issue.dayIndex + 1}, {dayLabel(issue.iso)}
                {issue.activity.time ? `, ${issue.activity.time}` : ""}
              </span>
            </button>
            {onAskAi && (
              <Button variant="ghost" icon={Sparkles} onClick={() => onAskAi(issue)} className="!px-3 text-[13px]">
                Ask the AI to move it
              </Button>
            )}
          </li>
        ))}
      </ul>
      {total > 0 && (
        <p className="mt-1 pt-3 border-t border-line-soft text-[13px] text-text-muted">
          {checked} of {total} places checked against Wikipedia and OpenStreetMap. Hours can change, so check close to the day.
        </p>
      )}
    </section>
  );
}

// The place card. stop: { activity, info, dayIndex, iso }
// photos={false} leaves the picture out (the offline view). A stop with no
// place info (info null: "Dinner at a local cafe") gets a plain card with
// the plan's words.
// onAsk(text), optional: types a question into the trip's AI chat (a stop's tip.ask)
export function PlaceSheet({ stop, onClose, onShowOnMap, onAskAi, onAsk, photos = true }) {
  const titleId = useId();
  const { activity, info, dayIndex, iso, tip } = stop;
  if (!info) {
    return (
      <Dialog labelledBy={titleId} onClose={onClose} className="max-w-lg">
        {photos ? (
          <SmartImage query={activity.imageQuery || activity.title} alt="" size={900} className="w-full h-48 sm:h-56 object-cover bg-raised" />
        ) : (
          <div aria-hidden="true" className="h-10" />
        )}
        <div className="p-5 sm:p-6">
          <p className="text-[13px] text-text-muted">
            Day {dayIndex + 1}
            {iso ? ` · ${dayLabel(iso)}` : ""}
            {activity.time ? ` · ${activity.time}` : ""}
          </p>
          <h2 id={titleId} className="mt-1 font-display text-2xl font-semibold leading-tight text-text">{activity.title}</h2>
          {activity.description && <p className="mt-3 text-sm leading-relaxed text-text">{activity.description}</p>}
          {tip?.tip && (
            <p className="mt-4 flex gap-2.5 rounded-xl bg-raised px-3.5 py-3 text-sm leading-relaxed text-text-2">
              <Lightbulb size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-soft light:text-amber-deep" />
              <span>
                <b className="font-semibold text-text">Good to know.</b> {tip.tip}
              </span>
            </p>
          )}
          {tip?.ask && onAsk && (
            <button
              type="button"
              onClick={() => onAsk(tip.ask)}
              className="mt-2.5 flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border border-line px-3.5 py-2.5 text-left hover:bg-raised"
            >
              <Sparkles size={16} aria-hidden="true" className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] text-text-muted">Ask the AI</span>
                <span className="block text-sm font-semibold text-text">{tip.ask}</span>
              </span>
            </button>
          )}
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" onClick={onClose}>Close</Button>
          </div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-lg">
      {!photos && <div aria-hidden="true" className="h-10" />}
      {photos && (
      <figure className="relative">
        {info.photo ? (
          <img src={info.photo.url} alt="" className="w-full h-48 sm:h-56 object-cover bg-raised" />
        ) : (
          <SmartImage
            query={activity.imageQuery || info.name}
            alt=""
            size={900}
            className="w-full h-48 sm:h-56 object-cover bg-raised"
          />
        )}
        {info.photo?.credit && (
          <figcaption className="absolute left-3 bottom-3 right-16 truncate">
            <a
              href={info.photo.page || undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#0E1222]/75 px-2.5 py-1 text-[11px] !text-[#FFFFFF] hover:underline"
            >
              Photo: {info.photo.credit}
            </a>
          </figcaption>
        )}
      </figure>
      )}

      <div className="p-5 sm:p-6">
        <p className="text-[13px] text-text-muted">
          Day {dayIndex + 1}
          {iso ? ` · ${dayLabel(iso)}` : ""}
          {activity.time ? ` · ${activity.time}` : ""}
        </p>
        <h2 id={titleId} className="mt-1 font-display text-2xl font-semibold leading-tight text-text">
          {info.name}
        </h2>
        {activity.title && activity.title !== info.name && <p className="mt-0.5 text-sm text-text-2">{activity.title}</p>}
        {activity.description && <p className="mt-2 text-sm leading-relaxed text-text">{activity.description}</p>}

        <Trust info={info} />

        {info.about && (
          <p className="mt-3 text-sm leading-relaxed text-text-2">
            {shortAbout(info.about)}{" "}
            {info.sources.wikipedia && (
              <a
                href={info.sources.wikipedia}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-text underline underline-offset-2 hover:no-underline whitespace-nowrap"
              >
                Read more
                <ExternalLink size={12} aria-hidden="true" className="inline ml-1 -mt-0.5" />
              </a>
            )}
          </p>
        )}

        <Hours info={info} iso={iso} onAskAi={onAskAi && (() => onAskAi(stop))} />

        {(info.fee || info.access || info.website || info.address) && (
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm text-text-2">
            {info.fee && <Fact icon={Ticket}>{info.fee}</Fact>}
            {info.access && <Fact icon={Accessibility}>{info.access}</Fact>}
            {info.website && (
              <Fact icon={Globe}>
                <a href={info.website} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:no-underline break-all">
                  {siteName(info.website)}
                </a>
              </Fact>
            )}
            {info.address && <Fact icon={MapPin}>{info.address}</Fact>}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {onShowOnMap && (
            <Button variant="secondary" icon={MapPin} onClick={() => onShowOnMap(stop)}>
              Show on the map
            </Button>
          )}
          <Button
            as="a"
            variant="ghost"
            icon={Navigation}
            href={`https://www.google.com/maps/dir/?api=1&destination=${info.lat},${info.lng}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Directions
          </Button>
        </div>

        <p className="mt-5 pt-4 border-t border-line-soft text-[12px] leading-relaxed text-text-muted">
          Checked {info.checked ? new Date(info.checked).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "recently"}
          {info.sources.wikidata && (
            <>
              {" · "}
              <Source href={info.sources.wikidata}>Wikidata</Source>
            </>
          )}
          {" · "}
          <Link to="/contact" className="underline underline-offset-2 hover:no-underline">
            Something wrong? Tell us
          </Link>
        </p>
      </div>
    </Dialog>
  );
}

// The badge and, in small type, where the info comes from.
function Trust({ info }) {
  const { wikipedia, openStreetMap } = info.sources;
  const sources = [wikipedia && ["Wikipedia", wikipedia], openStreetMap && ["OpenStreetMap", openStreetMap]].filter(Boolean);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
      {info.status === "verified" ? (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${teal.tint}`}>
          <BadgeCheck size={15} aria-hidden="true" />
          Verified
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold bg-raised text-text-2 border border-line-soft">
          <CircleHelp size={15} aria-hidden="true" />
          Partly checked
        </span>
      )}
      {info.kind && <span className="text-[13px] text-text-muted">{info.kind}</span>}
      <p className="basis-full text-[12px] text-text-muted">
        {info.status === "verified" ? "Matched on " : "Found on "}
        {sources.map(([name, href], i) => (
          <span key={name}>
            {i > 0 && " and "}
            <Source href={href}>{name}</Source>
          </span>
        ))}
        {info.status !== "verified" && sources.length === 1 ? " only" : ""}
      </p>
    </div>
  );
}

function Hours({ info, iso, onAskAi }) {
  const day = hoursOn(info, iso);
  const closed = day?.open === false;

  if (!info.hours) {
    if (!info.hoursExpected) return null;
    return (
      <div className="mt-4 rounded-2xl border border-line-soft bg-raised/60 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-text">
          <Clock size={16} aria-hidden="true" />
          Hours not confirmed
        </p>
        <p className="mt-1 text-[13px] text-text-muted">
          We couldn&apos;t confirm when it&apos;s open.{" "}
          {info.website ? (
            <>
              Check <span className="font-semibold text-text-2">{siteName(info.website)}</span> before you go.
            </>
          ) : (
            "Check before you go."
          )}
        </p>
      </div>
    );
  }

  const week = (
    <dl className="mt-1 grid grid-cols-[48px_minmax(0,1fr)] gap-y-1 text-[13px]">
      {info.hours.week.map((d) => (
        <div key={d.day} className={`contents ${d.date === iso ? "font-semibold text-text" : "text-text-muted"}`}>
          <dt>{d.day}</dt>
          <dd>{d.text.replace(/^Open /, "")}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className={`mt-4 rounded-2xl border px-4 py-3 ${closed ? "border-amber/50 bg-amber/[0.10]" : "border-line-soft bg-raised/60"}`}>
      {day ? (
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-[13px] text-text-muted">On your day, {dayLabel(iso)}</span>
          <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${closed ? amber.text : "text-text"}`}>
            {closed ? <TriangleAlert size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
            {closed ? closedText(day, iso) : day.text}
          </span>
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm font-semibold text-text">
          <Clock size={16} aria-hidden="true" />
          Opening hours
        </p>
      )}
      {day?.note && <p className="mt-1 text-[13px] text-text-2">{day.note}</p>}
      {closed && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-[13px] text-text-2 flex-1 min-w-[180px]">
            {day.why === "listed"
              ? "OpenStreetMap lists it as closed for now, perhaps for works. Check the official site, or ask the AI for something similar."
              : "It's planned for a day it's closed. Another day works, or ask the AI to swap it."}
          </p>
          {onAskAi && (
            <Button icon={Sparkles} onClick={onAskAi} className="text-[13px]">
              Ask the AI to move it
            </Button>
          )}
        </div>
      )}
      {day ? (
        <details className="group mt-2">
          <summary className="inline-flex items-center gap-1 min-h-[44px] cursor-pointer text-[13px] font-semibold text-text-2 hover:text-text list-none [&::-webkit-details-marker]:hidden">
            All week
            <ChevronDown size={14} aria-hidden="true" className="transition-transform group-open:rotate-180" />
          </summary>
          {week}
        </details>
      ) : (
        week
      )}
      <p className="mt-2 text-[12px] text-text-muted">
        {info.hours.seasonal ? `Hours change with the seasons; these are for ${day ? "the week of your trip" : "this week"}. ` : ""}
        From OpenStreetMap. Hours can change, so check the official site close to the day.
      </p>
    </div>
  );
}

function Fact({ icon, children }) {
  const Icon = icon;
  return (
    <li className="flex items-start gap-2 min-w-0">
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}
