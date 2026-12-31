import { useState } from "react";
import BackLink from "../BackLink";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, CloudOff, Loader2, RefreshCw } from "lucide-react";
import DayCard from "../itinerary/DayCard";
import PackingList from "../PackingList";
import { BeforeYouGo, PlaceSheet } from "../itinerary/PlaceInfo";
import { Button, Chip, Tabs } from "../ui";
import { phaseOf, plural, sortTrips } from "../trips/tripData";
import { formatTripDates } from "../../utils/tripOptions";
import { closedStops } from "../../utils/places";
import { savedWhen } from "../../utils/offline";

// The simple pages shown from the copy saved on this device (no connection,
// or the server isn't answering): text only, no photos, maps or menus, so
// nothing on them depends on the internet.

const WIDE = "mx-auto w-full max-w-page px-5 sm:px-8";
const CARD = "rounded-card bg-surface border border-line-soft";

function SavedLine({ savedAt, children }) {
  return (
    <p className="mt-2 flex items-start gap-2 text-sm text-text-2">
      <CloudOff size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <span>
        Saved on this device {savedWhen(savedAt)}. {children}
      </span>
    </p>
  );
}

const GROUPS = [
  { id: "soon", title: "Coming up", has: (p) => p === "now" || p === "ahead" },
  { id: "someday", title: "Someday", has: (p) => p === "someday" },
  { id: "past", title: "Past trips", has: (p) => p === "past" },
];

function TripLine({ trip }) {
  const days = trip.duration || trip.generatedItinerary?.days?.length || 1; // as My trips counts them
  const phase = phaseOf(trip);
  return (
    <li>
      <Link
        to={`/trips/${trip._id}`}
        className={`${CARD} flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-raised/60 transition`}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-text">{trip.title || trip.destination}</span>
          <span className="mt-0.5 block text-[13px] text-text-muted">
            {[trip.destination, trip.startDate ? formatTripDates(trip.startDate, days) : "No dates yet", plural(days, "day")].join(" · ")}
          </span>
        </span>
        {phase === "now" && (
          <Chip variant="label" color="teal" className="shrink-0">
            Under way
          </Chip>
        )}
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
      </Link>
    </li>
  );
}

// My trips, from the copy
export function OfflineTrips({ trips, savedAt }) {
  const sorted = sortTrips(trips, "soonest");
  return (
    <div className={`${WIDE} pb-20`}>
      <header className="pb-6 pt-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">My trips</h1>
        <SavedLine savedAt={savedAt}>Open any trip to read it.</SavedLine>
      </header>
      {sorted.length === 0 ? (
        <p className="rounded-[22px] border border-dashed border-line px-6 py-10 text-center text-text-2">
          No trips are saved on this device yet. Open My trips once while you're online.
        </p>
      ) : (
        <div className="space-y-8">
          {GROUPS.map((g) => {
            const list = sorted.filter((t) => g.has(phaseOf(t)));
            if (!list.length) return null;
            return (
              <section key={g.id} aria-labelledby={`offline-${g.id}`}>
                <h2 id={`offline-${g.id}`} className="mb-3 font-display text-lg font-semibold text-text">
                  {g.title}
                </h2>
                <ul className="space-y-2.5">
                  {list.map((t) => (
                    <TripLine key={t._id} trip={t} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: "plan", label: "Plan", panelId: "offline-panel" },
  { id: "packing", label: "Packing list", panelId: "offline-panel" },
  { id: "notes", label: "Notes", panelId: "offline-panel" },
];

// One trip, from the copy: the plan with each stop's hours, the packing list
// (kept on this device anyway) and the notes, to read.
export function OfflineTrip({ trip, places, savedAt }) {
  const [view, setView] = useState("plan");
  const [openStop, setOpenStop] = useState(null);
  const itinerary = trip.generatedItinerary || {};
  const days = itinerary.days || [];
  const dayCount = days.length || trip.duration || 1;
  const issues = closedStops(days, places, trip.startDate);
  const when = trip.startDate ? formatTripDates(trip.startDate, dayCount) : "No dates yet";

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-24 pt-6 sm:px-8 sm:pt-8">
      <BackLink
        to="/trips"
        label="My trips"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-text-2 hover:text-text"
      >
        {(words) => (
          <>
            <ArrowLeft size={16} aria-hidden="true" />
            {words}
          </>
        )}
      </BackLink>
      <header className="mt-2">
        <h1 className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[38px]">
          {trip.title || trip.destination}
        </h1>
        <p className="mt-1 text-text-2">{[trip.destination, when, plural(dayCount, "day")].join(" · ")}</p>
        {itinerary.summary && <p className="mt-3 max-w-[62ch] text-text-2">{itinerary.summary}</p>}
        <SavedLine savedAt={savedAt}>Editing, the map and the AI come back when you're online.</SavedLine>
      </header>

      <div className="mt-6">
        <Tabs tabs={TABS} value={view} onChange={setView} label="Trip views" />
        <div role="tabpanel" id="offline-panel" aria-labelledby={`tab-${view}`} className="pt-6">
          {view === "plan" &&
            (days.length ? (
              <div className="space-y-4">
                <BeforeYouGo issues={issues} checked={0} total={0} onOpen={setOpenStop} />
                {days.map((day, i) => (
                  <DayCard
                    key={day.day ?? i}
                    day={day}
                    index={i}
                    places={places}
                    startDate={trip.startDate}
                    onOpenPlace={setOpenStop}
                    photos={false}
                  />
                ))}
              </div>
            ) : (
              <p className={`${CARD} px-6 py-10 text-center text-text-2`}>This trip has no days yet.</p>
            ))}
          {view === "packing" && <PackingList packingList={itinerary.packingList || []} storageKey={trip._id} />}
          {view === "notes" && (
            <section className={`${CARD} p-5 sm:p-6`}>
              <h2 className="font-display text-lg font-semibold text-text">Notes</h2>
              {trip.notes ? (
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-text">{trip.notes}</p>
              ) : (
                <p className="mt-2 text-sm text-text-muted">No notes for this trip.</p>
              )}
            </section>
          )}
        </div>
      </div>

      {openStop && <PlaceSheet stop={openStop} onClose={() => setOpenStop(null)} photos={false} />}
    </div>
  );
}

// A small bar under the navbar while the copy is on screen and the connection
// is back: "Getting the latest…", then "Show it", which swaps in the real page.
export function LatestBar({ status, onShow, onRetry }) {
  if (status === "none" || status === "offline") return null;
  const text = {
    waiting: "Nostosa isn't answering yet. It may be waking up.",
    loading: "Back online. Getting the latest…",
    ready: "Back online. The latest version is ready.",
  }[status];
  if (!text) return null;
  return (
    <div className="pointer-events-none fixed inset-x-3 top-[84px] z-30 flex justify-center">
      <div
        role="status"
        className="pointer-events-auto flex max-w-md items-center gap-2 rounded-full border border-line bg-raised py-1.5 pl-4 pr-1.5 text-sm font-semibold text-text shadow-float"
      >
        {status === "loading" && <Loader2 size={16} aria-hidden="true" className="shrink-0 animate-spin text-accent" />}
        <span className={status === "loading" ? "py-2.5 pr-3" : ""}>{text}</span>
        {status === "ready" && (
          <Button icon={RefreshCw} onClick={onShow} className="shrink-0 !h-10 !px-4">
            Show it
          </Button>
        )}
        {status === "waiting" && (
          <Button variant="secondary" onClick={onRetry} className="shrink-0 !h-10 !px-4">
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
