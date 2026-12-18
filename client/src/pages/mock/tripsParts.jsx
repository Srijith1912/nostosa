import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, CalendarPlus, Check, CloudSun, Copy, Eye, EyeOff, Map as MapIcon, MapPin, MoreVertical, PenLine,
  Pencil, Plus, Repeat, Share2, Sparkles, Trash2, X,
} from "lucide-react";
import SmartImage from "../../components/SmartImage";
import { Button, Chip, DuskScene, labelClasses } from "../../components/ui";
import { budgetLabel, formatTripDates, travellersLabel, TRAVELLER_OPTIONS } from "../../utils/tripOptions";
import {
  countdown, dayOfTrip, daysTo, forecastFrom, localDay, monthYear, phaseOf, placeName, plural, shortDate, today,
} from "./tripsMock";

// Pieces of the dev-only My trips mockups. onAction(kind, trip) is handled by
// the page: open, edit, duplicate, profile, delete, dates, post, again, pack.

export function Note({ on, title, isNew = false, children }) {
  if (!on) return null;
  return (
    <div className="mb-3 rounded-xl border border-dashed border-violet bg-violet/[0.12] px-3 py-2 text-[13px] leading-snug text-violet-soft light:text-violet-deep">
      <span className="font-bold">{title}</span>
      {isNew && <span className="ml-2 rounded-full bg-violet px-2 py-0.5 text-[13px] font-bold text-violet-ink">New</span>}
      <span className="block">{children}</span>
    </div>
  );
}

const whoColor = (v) => TRAVELLER_OPTIONS.find((o) => o.value === v)?.color;
const dates = (trip) => formatTripDates(trip.start, trip.duration) || "No dates yet";

export function PhaseChip({ trip }) {
  const phase = phaseOf(trip);
  if (phase === "now") return <Chip variant="label" color="teal">Day {dayOfTrip(trip)} of {trip.duration}</Chip>;
  if (phase === "ahead") return <Chip variant="label" color="amber">{countdown(trip)}</Chip>;
  if (phase === "someday") return <Chip variant="label" color="violet">Someday</Chip>;
  return null;
}

export function TripMenu({ trip, onAction }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const item = (kind, label, Icon, look = "text-text") => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        onAction(kind, trip);
      }}
      className={`flex min-h-[44px] w-full items-center gap-3 px-4 text-sm font-medium hover:bg-raised ${look}`}
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-label={`More for ${trip.title}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full text-text-muted transition hover:bg-raised hover:text-text"
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-30 w-56 rounded-field border border-line bg-surface py-1.5 shadow-float">
          {item("edit", "Edit itinerary", Pencil)}
          {item("duplicate", "Duplicate", Copy)}
          {phaseOf(trip) === "someday" && item("dates", "Pick dates", CalendarPlus)}
          {item("share", "Share link", Share2)}
          {item("profile", trip.shown ? "Hide from profile" : "Show on profile", trip.shown ? EyeOff : Eye)}
          {item("delete", "Delete", Trash2, "text-coral-soft light:text-coral-deep")}
        </div>
      )}
    </div>
  );
}

export function PackingBar({ trip, className = "" }) {
  const { done, total } = trip.packing;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-semibold text-text-2">Packing</span>
        <span className="text-text-muted">{done} of {total} packed</span>
      </div>
      <div role="progressbar" aria-label="Packing" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-teal transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// What's left to do before going, as ticks
export function Readiness({ trip }) {
  const forecast = forecastFrom(trip);
  const items = [
    { done: true, label: "Dates set" },
    { done: trip.places.pinned === trip.places.total, label: `${trip.places.pinned} of ${trip.places.total} places on the map` },
    { done: trip.packing.done === trip.packing.total, label: trip.packing.done ? `${trip.packing.total - trip.packing.done} things left to pack` : "Packing not started" },
    { done: forecast <= today(), label: forecast <= today() ? trip.weather || "Forecast ready" : `Forecast from ${shortDate(forecast)}` },
    { done: trip.shared, label: trip.shared ? "Link shared" : "Not shared yet" },
  ];
  return (
    <ul aria-label="Getting ready" className="grid gap-x-5 gap-y-1.5 text-[13px] sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.label} className={`flex items-center gap-2 ${i.done ? "text-text-2" : "text-text-muted"}`}>
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${i.done ? "bg-teal text-teal-ink" : "border border-line"}`}>
            {i.done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
          </span>
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function Photo({ trip, className = "", children }) {
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`}>
      <SmartImage query={trip.destination} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.04]" />
      {children}
    </div>
  );
}

// The action that fits where a trip is in time
function PhaseAction({ trip, onAction }) {
  const phase = phaseOf(trip);
  if (phase === "ahead" || phase === "now") return <PackingBar trip={trip} />;
  if (phase === "someday") {
    return <Button variant="secondary" icon={CalendarPlus} onClick={() => onAction("dates", trip)} className="w-full">Pick dates</Button>;
  }
  if (!trip.posted) {
    return <Button variant="secondary" icon={PenLine} onClick={() => onAction("post", trip)} className="w-full">How was it? Post a photo</Button>;
  }
  return <Button variant="ghost" icon={Repeat} onClick={() => onAction("again", trip)} className="-ml-3">Plan it again</Button>;
}

export function TripCard({ trip, onAction, phaseAction = true }) {
  const color = whoColor(trip.travellers);
  return (
    <article className="group/card flex flex-col">
      <button type="button" aria-label={`Open ${trip.title}`} onClick={() => onAction("open", trip)} className="relative block w-full overflow-hidden rounded-[22px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <Photo trip={trip} className="aspect-[16/10] rounded-[22px]">
          <span className="absolute left-3 top-3 flex gap-1.5">
            {color && <Chip variant="label" color={color}>{travellersLabel(trip.travellers)}</Chip>}
          </span>
          <span className="absolute right-3 top-3"><PhaseChip trip={trip} /></span>
          {trip.shown && (
            <span title="On your profile" className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1F33]/70 text-[#FFFFFF] backdrop-blur">
              <Eye size={16} aria-label="On your profile" />
            </span>
          )}
        </Photo>
      </button>
      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-lg font-semibold leading-snug">{trip.title}</h3>
          <p className="truncate text-[13px] text-text-2">{dates(trip)} · {plural(trip.duration, "day")} · {budgetLabel(trip.budget)}</p>
        </div>
        <TripMenu trip={trip} onAction={onAction} />
      </div>
      {phaseAction && <div className="mt-2"><PhaseAction trip={trip} onAction={onAction} /></div>}
    </article>
  );
}

export function PlanTile({ className = "" }) {
  return (
    <Link
      to="/planner"
      className={`flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-dashed border-line text-text-2 transition hover:border-accent hover:text-text ${className}`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-on"><Plus size={22} aria-hidden="true" /></span>
      <span className="font-display text-lg font-semibold">Plan another trip</span>
    </Link>
  );
}

function Stat({ icon, color, value, label }) {
  const Icon = icon;
  return (
    <div className="rounded-2xl bg-raised/70 px-4 py-3">
      <Icon size={18} aria-hidden="true" className={labelClasses(color).text} />
      <p className="mt-1.5 font-display text-xl font-semibold leading-none">{value}</p>
      <p className="mt-1 text-[13px] text-text-2">{label}</p>
    </div>
  );
}

// The feature card: the trip under way, else the next one
export function NextUp({ trip, then, onAction, notes }) {
  const now = phaseOf(trip) === "now";
  const forecast = forecastFrom(trip);
  return (
    <section aria-label={now ? "Happening now" : "Next up"} className="overflow-hidden rounded-[28px] border border-line bg-surface md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Photo trip={trip} className="aspect-[16/10] md:aspect-auto md:min-h-[340px]">
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0D1020]/60 to-transparent md:bg-gradient-to-r" />
        <span className="absolute bottom-4 left-5 text-[#FFFFFF]">
          <span className="block font-display text-[44px] font-bold leading-none">{now ? `Day ${dayOfTrip(trip)}` : daysTo(trip)}</span>
          <span className="text-sm font-semibold">{now ? `of ${trip.duration} in ${placeName(trip.destination)}` : `days to ${placeName(trip.destination)}`}</span>
        </span>
      </Photo>
      <div className="p-5 sm:p-7">
        <Note on={notes} title="Changes with time">Before a trip it's a checklist. While you're there it shows today's plan. A day after, it asks for a photo.</Note>
        <p className={`text-[13px] font-semibold ${labelClasses("amber").text}`}>{now ? "Happening now" : `Next up · ${countdown(trip).toLowerCase()}`}</p>
        <h2 className="mt-1 font-display text-[28px] font-semibold leading-tight">{trip.title}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip color="amber">{dates(trip)}</Chip>
          <Chip color="teal">{budgetLabel(trip.budget)}</Chip>
          {trip.travellers && <Chip color={whoColor(trip.travellers)}>{travellersLabel(trip.travellers)}</Chip>}
        </div>
        {now ? (
          <div className="mt-5">
            <p className="text-[13px] font-semibold text-text-2">Today</p>
            <ol className="mt-2 space-y-2">
              {trip.todayPlan.map((a) => (
                <li key={a.time} className="flex gap-3 text-[15px]">
                  <span className="w-12 shrink-0 font-semibold text-text-muted">{a.time}</span>
                  {a.title}
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <>
            <PackingBar trip={trip} className="mt-5" />
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <Stat icon={MapIcon} color="sky" value={trip.duration} label="days planned" />
              <Stat icon={MapPin} color="coral" value={`${trip.places.pinned}/${trip.places.total}`} label="places pinned" />
              <Stat icon={CloudSun} color="violet" value={forecast <= today() ? trip.weather : shortDate(forecast)} label={forecast <= today() ? "forecast" : "forecast from"} />
            </div>
          </>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button iconRight={ArrowRight} onClick={() => onAction("open", trip)}>{now ? "Open today" : "Open trip"}</Button>
          <Button variant="secondary" icon={Pencil} onClick={() => onAction("edit", trip)}>Edit itinerary</Button>
          {!now && <Button variant="ghost" onClick={() => onAction("pack", trip)}>Pack</Button>}
        </div>
        {then && (
          <button type="button" onClick={() => onAction("open", then)} className="mt-4 flex min-h-[44px] items-center gap-2 text-left text-sm text-text-2 hover:text-text">
            <span>Then <span className="font-semibold text-text">{then.title}</span>, {countdown(then).toLowerCase()}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

// Layout B's banner: one big number over the photo
export function CountdownBanner({ trip, onAction }) {
  const now = phaseOf(trip) === "now";
  const { done, total } = trip.packing;
  const ring = 2 * Math.PI * 26;
  return (
    <section aria-label={trip.title} className="relative overflow-hidden rounded-[28px]">
      <Photo trip={trip} className="h-[320px] sm:h-[380px]">
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0D1020]/85 via-[#0D1020]/30 to-transparent" />
      </Photo>
      <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-4 text-[#FFFFFF] sm:inset-x-8 sm:bottom-7">
        <div>
          <p className="text-sm font-semibold opacity-90">{now ? "You're in" : "Counting down to"} {placeName(trip.destination)}</p>
          <p className="font-display text-[64px] font-bold leading-none sm:text-[88px]">{now ? `Day ${dayOfTrip(trip)}` : daysTo(trip)}<span className="ml-3 text-2xl font-semibold sm:text-3xl">{now ? `of ${trip.duration}` : "days"}</span></p>
          <p className="mt-1 font-display text-xl font-semibold">{trip.title}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16">
            <svg viewBox="0 0 60 60" className="h-16 w-16 -rotate-90" aria-hidden="true">
              <circle cx="30" cy="30" r="26" fill="none" stroke="#FFFFFF" strokeOpacity=".25" strokeWidth="5" />
              <circle cx="30" cy="30" r="26" fill="none" stroke="#5FD3BC" strokeWidth="5" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - done / total)} />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold">{Math.round((done / total) * 100)}%</span>
          </div>
          <span className="text-sm">packed</span>
          <Button variant="light" iconRight={ArrowRight} onClick={() => onAction("open", trip)}>Open trip</Button>
        </div>
      </div>
    </section>
  );
}

export function Shelf({ title, hint, children, notes }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
        {hint && <p className="text-sm text-text-muted">{hint}</p>}
      </div>
      {notes}
      <div className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 [scrollbar-width:none]">{children}</div>
    </section>
  );
}

// A trip with no dates: lighter, and asks for them
export function DreamCard({ trip, onAction }) {
  return (
    <article className="group/card w-[250px] shrink-0 snap-start rounded-[22px] border border-dashed border-violet/60 p-2.5">
      <Photo trip={trip} className="aspect-[4/3] rounded-2xl" />
      <div className="px-1.5 pt-3">
        <h3 className="truncate font-display text-[17px] font-semibold">{trip.title}</h3>
        <p className="text-[13px] text-text-2">{plural(trip.duration, "day")} · {budgetLabel(trip.budget)}</p>
        <Button variant="ghost" icon={CalendarPlus} onClick={() => onAction("dates", trip)} className="-ml-3 mt-1">Pick dates</Button>
      </div>
    </article>
  );
}

// A trip that's over: a memory, with a nudge to post
export function MemoryCard({ trip, onAction }) {
  return (
    <article className="group/card w-[280px] shrink-0 snap-start">
      <button type="button" onClick={() => onAction("open", trip)} className="block w-full text-left">
        <Photo trip={trip} className="aspect-square rounded-[22px] saturate-[.8]">
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0D1020]/80 to-transparent" />
          <span className="absolute inset-x-4 bottom-3.5 text-[#FFFFFF]">
            <span className="block text-[13px] font-semibold opacity-90">{monthYear(trip)}</span>
            <span className="block font-display text-lg font-semibold leading-snug">{trip.title}</span>
          </span>
        </Photo>
      </button>
      {!trip.posted ? (
        <Button variant="secondary" icon={PenLine} onClick={() => onAction("post", trip)} className="mt-2.5 w-full">How was it? Post a photo</Button>
      ) : (
        <Button variant="ghost" icon={Repeat} onClick={() => onAction("again", trip)} className="mt-1.5 -ml-3">Plan it again</Button>
      )}
    </article>
  );
}

// Twelve months, with each dated trip as a bar
export function YearStrip({ trips, onPick, onDates, notes }) {
  const first = today();
  first.setDate(1);
  first.setMonth(first.getMonth() - 3);
  const months = Array.from({ length: 12 }, (_, i) => new Date(first.getFullYear(), first.getMonth() + i, 1));
  const end = new Date(first.getFullYear(), first.getMonth() + 12, 1);
  const span = end - first;
  const at = (d) => Math.min(100, Math.max(0, ((d - first) / span) * 100));
  const dated = trips.filter((t) => t.start && localDay(t.start, t.duration) > first && localDay(t.start) < end)
    .sort((a, b) => a.start.localeCompare(b.start));
  // A trip is a short bar with its name after it. Ones whose bar or name
  // would touch go on separate rows (a strip at least 760px wide, so a name
  // takes about 8px a letter)
  const lanes = [];
  const placed = dated.map((t) => {
    const left = at(localDay(t.start));
    const width = at(localDay(t.start, t.duration)) - left;
    const reach = left + Math.max(width, 1.6) + ((placeName(t.destination).length * 8 + 28) / 760) * 100;
    let lane = lanes.findIndex((until) => until <= left);
    if (lane < 0) lane = lanes.push(0) - 1;
    lanes[lane] = reach;
    return { t, lane, left, width };
  });
  const someday = trips.filter((t) => !t.start);
  const BAR = { now: "bg-teal", ahead: "bg-amber", past: "bg-text-muted/50" };
  return (
    <section aria-label="Your year" className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
      <Note on={notes} title="See the year at a glance" isNew>Gaps, long weekends and clashes show up at once. Two trips that overlap sit on separate rows, so a clash is easy to spot.</Note>
      <div className="overflow-x-auto [scrollbar-width:thin]">
        <div className="relative min-w-[760px] [container-type:inline-size]">
          <div className="grid grid-cols-12 border-b border-line pb-2 text-[13px] text-text-muted">
            {months.map((m) => (
              <span key={m.toISOString()} className={m.getMonth() === 0 ? "font-semibold text-text-2" : ""}>
                {m.toLocaleDateString(undefined, { month: "short" })}{m.getMonth() === 0 ? ` ${m.getFullYear()}` : ""}
              </span>
            ))}
          </div>
          <div className="relative mt-3" style={{ height: Math.max(1, lanes.length) * 52 }}>
            <div aria-hidden="true" className="absolute inset-y-[-12px] grid w-full grid-cols-12">
              {months.map((m) => <span key={m.toISOString()} className="border-l border-line/50" />)}
            </div>
            <span aria-hidden="true" className="absolute inset-y-[-12px] w-0.5 rounded bg-accent" style={{ left: `${at(today())}%` }}>
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-accent" />
            </span>
            {placed.map(({ t, lane, left, width }) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onPick(t)}
                title={`${t.title}, ${formatTripDates(t.start, t.duration)}`}
                aria-label={`${t.title}, ${formatTripDates(t.start, t.duration)}`}
                className="group/bar absolute flex h-11 items-center gap-2 whitespace-nowrap rounded-full pr-2 text-[13px] font-semibold text-text-2 hover:text-text"
                style={{ top: lane * 52, left: `${left}%` }}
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
          <span className="mr-1 text-[13px] font-semibold text-text-2">No dates yet</span>
          {someday.map((t) => (
            <Chip key={t.id} variant="filter" icon={CalendarPlus} onClick={() => onDates(t)}>{placeName(t.destination)}</Chip>
          ))}
        </div>
      )}
    </section>
  );
}

// A compact line, for long lists
export function TripRow({ trip, onAction }) {
  return (
    <li className="group/card flex items-center gap-4 py-2.5">
      <button type="button" onClick={() => onAction("open", trip)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
        <Photo trip={trip} className="h-16 w-24 shrink-0 rounded-2xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[17px] font-semibold">{trip.title}</span>
          <span className="block truncate text-[13px] text-text-2">{dates(trip)} · {plural(trip.duration, "day")} · {budgetLabel(trip.budget)}</span>
        </span>
      </button>
      <span className="hidden sm:block"><PhaseChip trip={trip} /></span>
      <TripMenu trip={trip} onAction={onAction} />
    </li>
  );
}

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onClose, toast.undo ? 6000 : 3500);
    return () => clearTimeout(id);
  }, [toast, onClose]);
  if (!toast) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[124px] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#F4EFE6] px-4 py-2.5 text-sm font-semibold text-[#1A1F33] shadow-float sm:bottom-20">
      <Sparkles size={16} aria-hidden="true" className="shrink-0" />
      <span className="flex-1">{toast.text}</span>
      {toast.undo && <button type="button" onClick={toast.undo} className="min-h-[44px] px-2 font-bold underline underline-offset-4">Undo</button>}
      <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-9 items-center justify-center"><X size={16} aria-hidden="true" /></button>
    </div>
  );
}

export function EmptyTrips() {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-line">
      <div className="relative h-[220px] sm:h-[260px]"><DuskScene /></div>
      <div className="relative -mt-10 px-6 pb-10 text-center">
        <h2 className="font-display text-2xl font-semibold">No trips yet</h2>
        <p className="mx-auto mt-2 max-w-md text-text-2">Tell Nostosa where and for how long, and it drafts a day-by-day plan you can change. Every trip you save lands here.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button as={Link} to="/planner" icon={Plus}>Plan your first trip</Button>
          <Button as={Link} to="/" variant="secondary">Find somewhere</Button>
        </div>
      </div>
    </section>
  );
}
