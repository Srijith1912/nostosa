import { useEffect } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CalendarPlus, CheckCircle2, Eye, ImagePlus, Plus, Repeat, RotateCcw, Trash2, UsersRound, X } from "lucide-react";
import SmartImage from "../SmartImage";
import { Button, Chip, DuskScene, labelClasses } from "../ui";
import { budgetLabel, formatTripDates, travellersLabel } from "../../utils/tripOptions";
import TripMenu from "./TripMenu";
import { UNDO_MS, countdown, dayOfTrip, phaseOf, plural, whoColor } from "./tripData";

// The pieces of My trips. onAction(kind, trip) is handled by the page.

const dates = (trip) => formatTripDates(trip.startDate, trip.duration) || "No dates yet";

// A trip someone else made, shared with you by a group
const notMine = (trip) => trip.mine === false;

// "Lisbon crew" (and who made it) under a group trip's title
function GroupLine({ trip }) {
  if (!trip.group?.name) return null;
  return (
    <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] text-text-muted">
      <UsersRound size={13} aria-hidden="true" className="shrink-0" />
      <span className="truncate">
        <span className="sr-only">In the group </span>
        {trip.group.name}
        {notMine(trip) && trip.madeBy ? ` · made by ${trip.madeBy.split(" ")[0]}` : ""}
      </span>
    </p>
  );
}

export function PhaseChip({ trip }) {
  const phase = phaseOf(trip);
  if (phase === "now") return <Chip variant="label" color="teal">Day {dayOfTrip(trip)} of {trip.duration}</Chip>;
  if (phase === "ahead") return <Chip variant="label" color="amber">{countdown(trip)}</Chip>;
  if (phase === "someday") return <Chip variant="label" color="violet">Someday</Chip>;
  return null;
}

export function PackingBar({ packing, className = "" }) {
  const { done, total } = packing;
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

// The last line of a card fits where the trip is in time
function PhaseAction({ trip, packing, onAction }) {
  const phase = phaseOf(trip);
  if (notMine(trip)) {
    return phase === "past" ? <Button variant="secondary" icon={Repeat} onClick={() => onAction("again", trip)} className="w-full">Plan it again</Button> : null;
  }
  if (phase === "someday") {
    return <Button variant="secondary" icon={CalendarPlus} onClick={() => onAction("dates", trip)} className="w-full">Pick dates</Button>;
  }
  if (phase === "past") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={ImagePlus} onClick={() => onAction("post", trip)} className="flex-1">Post a photo</Button>
        <Button variant="secondary" icon={Repeat} onClick={() => onAction("again", trip)} className="flex-1">Plan it again</Button>
      </div>
    );
  }
  return packing.total > 0 ? <PackingBar packing={packing} /> : null;
}

export function TripCard({ trip, packing, onAction }) {
  const color = whoColor(trip.travellers);
  return (
    // The whole card opens the trip (the title's link stretches over it);
    // the menu and the buttons sit above it
    <article className="group/card relative flex flex-col">
      <div className="relative block aspect-[16/10] overflow-hidden rounded-[22px] bg-raised">
        <SmartImage query={trip.destination} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.04]" />
        {color && <span className="absolute left-3 top-3"><Chip variant="label" color={color}>{travellersLabel(trip.travellers)}</Chip></span>}
        <span className="absolute right-3 top-3"><PhaseChip trip={trip} /></span>
        {trip.showOnProfile && (
          <span title="On your profile" className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1F33]/70 text-[#FFFFFF] backdrop-blur">
            <Eye size={16} aria-label="On your profile" />
          </span>
        )}
      </div>
      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-lg font-semibold leading-snug">
            <Link to={`/trips/${trip._id}`} className="after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[22px] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent">{trip.title}</Link>
          </h3>
          <p className="truncate text-[13px] text-text-2">
            {dates(trip)} · {plural(trip.duration, "day")} · {budgetLabel(trip.budget)}
          </p>
          <GroupLine trip={trip} />
        </div>
        <div className="relative z-[2]"><TripMenu trip={trip} onAction={onAction} /></div>
      </div>
      <div className="relative z-[2] mt-2 empty:hidden">
        <PhaseAction trip={trip} packing={packing} onAction={onAction} />
      </div>
    </article>
  );
}

// One line per trip, under the year strip
export function TripRow({ trip, onAction }) {
  return (
    <li className="group/card relative flex items-center gap-4 py-2.5">
      <Link to={`/trips/${trip._id}`} className="flex min-w-0 flex-1 items-center gap-4 after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent">
        <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-2xl bg-raised">
          <SmartImage query={trip.destination} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[17px] font-semibold">{trip.title}</span>
          <span className="block truncate text-[13px] text-text-2">{dates(trip)} · {plural(trip.duration, "day")} · {budgetLabel(trip.budget)}</span>
          {trip.group?.name && (
            <span className="flex min-w-0 items-center gap-1 text-[13px] text-text-muted">
              <UsersRound size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{trip.group.name}</span>
            </span>
          )}
        </span>
      </Link>
      <span className="hidden sm:block"><PhaseChip trip={trip} /></span>
      <div className="relative z-[2]"><TripMenu trip={trip} onAction={onAction} /></div>
    </li>
  );
}

export function PlanTile() {
  return (
    <Link
      to="/planner"
      className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-dashed border-line text-text-2 transition hover:border-accent hover:text-text"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-on"><Plus size={22} aria-hidden="true" /></span>
      <span className="font-display text-lg font-semibold">Plan another trip</span>
    </Link>
  );
}

export function EmptyTrips() {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-line">
      <div className="relative h-[200px] sm:h-[260px]"><DuskScene /></div>
      <div className="relative -mt-8 px-6 pb-10 text-center">
        <h2 className="font-display text-2xl font-semibold">No trips yet</h2>
        <p className="mx-auto mt-2 max-w-md text-text-2">
          Tell Nostosa where and for how long, and it drafts a day-by-day plan you can change. Every trip you save lands here.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button as={Link} to="/planner" icon={Plus}>Plan your first trip</Button>
          <Button as={Link} to="/" variant="secondary">Find somewhere</Button>
        </div>
      </div>
    </section>
  );
}

// A short message at the bottom of the screen, with an optional Undo
// Restarts the Undo countdown bar for each new message
const runs = new WeakMap();
let lastRun = 0;
const runOf = (toast) => {
  if (!runs.has(toast)) runs.set(toast, ++lastRun);
  return runs.get(toast);
};

// A message at the bottom of the screen. { text, undo?, error? }: with undo it
// stays 6s with an Undo button and a bar running down; otherwise 4s.
export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onClose, toast.undo ? UNDO_MS : 4000);
    return () => clearTimeout(id);
  }, [toast, onClose]);
  if (!toast) return null;
  const Icon = toast.undo ? Trash2 : toast.error ? AlertCircle : CheckCircle2;
  const look = toast.undo || toast.error ? labelClasses("coral").tint : labelClasses("teal").tint;
  return (
    <div role="status" className="above-nav fixed inset-x-3 bottom-4 z-50 mx-auto max-w-md overflow-hidden rounded-2xl border border-line bg-raised text-text shadow-float sm:bottom-6">
      <div className="flex items-center gap-3 py-2 pl-3 pr-1.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${look}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 break-words py-1.5 text-sm font-semibold">{toast.text}</p>
        {toast.undo && (
          <Button icon={RotateCcw} onClick={toast.undo} className="shrink-0 !px-4">
            Undo
          </Button>
        )}
        <button type="button" aria-label="Close message" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-2 hover:bg-bg/40 hover:text-text">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {toast.undo && (
        <div aria-hidden="true" className="h-1 bg-line motion-reduce:hidden">
          <div key={runOf(toast)} className="toast-countdown h-full origin-left bg-accent" style={{ animationDuration: `${UNDO_MS}ms` }} />
        </div>
      )}
    </div>
  );
}
