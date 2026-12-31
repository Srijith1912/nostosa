import AutoRetry from "../components/AutoRetry";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import Layout from "../components/Layout";
import NextUp from "../components/trips/NextUp";
import PickDatesDialog from "../components/trips/PickDatesDialog";
import { EmptyTrips, PlanTile, Toast, TripCard, TripRow } from "../components/trips/TripParts";
import YearStrip from "../components/trips/YearStrip";
import { LatestBar, OfflineTrips } from "../components/offline/OfflineViews";
import useLatest from "../components/offline/useLatest";
import {
  SORTS, TABS, comingUp, inTab, matches, packingOf, phaseOf, plural, sortTrips, statsOf, UNDO_MS,
} from "../components/trips/tripData";
import { Button, ConfirmDialog, Input, Segmented, Select, Tabs } from "../components/ui";
import { errorText } from "../services/serverStatus";
import {
  deleteTripById, getTrips, removeTripOnLeave, saveTrip, setTripOnProfile, setTripSharing, updateTrip,
} from "../services/tripService";

const WIDE = "mx-auto w-full max-w-page px-5 sm:px-8";
const VIEWS = [
  { value: "grid", label: "Grid" },
  { value: "year", label: "Year" },
];

function Loading() {
  return (
    <div role="status" aria-label="Loading your trips" className="skeleton">
      <div className="h-[360px] rounded-[28px] bg-raised" />
      <div className="mt-10 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="aspect-[16/10] rounded-[22px] bg-raised" />)}
      </div>
    </div>
  );
}

function TabEmpty({ tab, q }) {
  const text = q
    ? `No trip matches "${q}".`
    : {
        upcoming: "Nothing coming up. Give a someday trip its dates, or plan a new one.",
        past: "No trips behind you yet. A trip moves here the day after it ends.",
        someday: "Every trip has dates. Trips saved without them wait here.",
        all: "No trips here.",
      }[tab];
  return <p className="rounded-[22px] border border-dashed border-line px-6 py-10 text-center text-text-2">{text}</p>;
}

// Everything copied except the dates, the link and the profile switch
const copyOf = (t) => ({
  title: `${t.title} (copy)`,
  destination: t.destination,
  budget: t.budget,
  duration: t.duration,
  interests: t.interests,
  travelStyle: t.travelStyle,
  travellers: t.travellers,
  generatedItinerary: t.generatedItinerary,
  notes: t.notes,
});

const againLink = (t) => {
  const q = new URLSearchParams({ destination: t.destination, duration: t.duration, budget: t.budget });
  if (t.travelStyle) q.set("pace", t.travelStyle);
  if (t.travellers) q.set("travellers", t.travellers);
  if (t.interests?.length) q.set("interests", t.interests.join(","));
  return `/planner?${q}`;
};

export default function SavedTripsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [trips, setTrips] = useState(null); // null while loading, or "error"
  const [copyFrom, setCopyFrom] = useState(null); // when the copy on this device was saved, if that's what shows
  const [hidden, setHidden] = useState(() => new Set()); // deleted, waiting for Undo
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("soonest");
  const [toast, setToast] = useState(null);
  const [asking, setAsking] = useState(null); // the trip behind "Delete?"
  const [picking, setPicking] = useState(null); // the trip getting dates
  const waiting = useRef(new Map()); // trip id → the timer that deletes it
  const closeToast = useCallback(() => setToast(null), []);

  // Only the latest load counts (one can be overtaken by the copy, below)
  const loads = useRef(0);
  const load = useCallback(() => {
    const n = ++loads.current;
    getTrips()
      .then((found) => {
        if (n !== loads.current) return;
        setTrips(Array.isArray(found) ? found : found?.trips || []);
        setCopyFrom(found?.offline?.savedAt || null);
      })
      .catch(() => n === loads.current && setTrips("error"));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Still loading when the connection drops: show the copy now instead
  const stillLoading = trips === null;
  useEffect(() => {
    if (!stillLoading) return undefined;
    window.addEventListener("offline", load);
    return () => window.removeEventListener("offline", load);
  }, [stillLoading, load]);

  // Showing the saved copy: the real list loads in the background once there's
  // a connection, and comes in when "Show it" is tapped
  const fresh = useLatest(Boolean(copyFrom), getTrips);
  const showLatest = () => {
    setTrips(fresh.latest?.trips || []);
    setCopyFrom(null);
    fresh.clear();
    window.scrollTo({ top: 0 });
  };

  // A delete still waiting for Undo goes through when the page is left
  useEffect(() => {
    const pending = waiting.current;
    const flush = () => {
      pending.forEach((timer, id) => {
        clearTimeout(timer);
        removeTripOnLeave(id);
      });
      pending.clear();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  // Mine (everything you made, in a group or not) or Shared with me (group
  // trips other people made): ?whose=shared
  const everything = useMemo(() => (Array.isArray(trips) ? trips.filter((t) => !hidden.has(t._id)) : []), [trips, hidden]);
  const sharedCount = everything.filter((t) => t.mine === false).length;
  const whose = params.get("whose") === "shared" && sharedCount ? "shared" : "mine";
  const all = useMemo(() => everything.filter((t) => (whose === "shared" ? t.mine === false : t.mine !== false)), [everything, whose]);
  const packing = useMemo(() => new Map(all.map((t) => [t._id, packingOf(t)])), [all]);

  const tabs = TABS.map((t) => ({ ...t, count: inTab(all, t.id).length }));
  const asked = params.get("tab");
  // Upcoming first, unless there's nothing coming up
  const tab = TABS.some((t) => t.id === asked) ? asked : tabs[0].count ? "upcoming" : "all";
  const view = params.get("view") === "year" ? "year" : "grid";
  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const list = sortTrips(inTab(all, tab), sort).filter((t) => matches(t, q));
  const [featured, then] = comingUp(all);
  const { countries, days } = statsOf(all);

  const patch = (id, values) => setTrips((ts) => ts.map((t) => (t._id === id ? { ...t, ...values } : t)));
  const unhide = (id) =>
    setHidden((h) => {
      const next = new Set(h);
      next.delete(id);
      return next;
    });

  // Deleting asks first, then waits a few seconds for Undo before it happens
  const remove = (trip) => {
    const id = trip._id;
    setHidden((h) => new Set(h).add(id));
    const timer = setTimeout(async () => {
      waiting.current.delete(id);
      try {
        await deleteTripById(id);
        setTrips((ts) => ts.filter((t) => t._id !== id));
      } catch {
        unhide(id);
        setToast({ text: `Couldn't delete "${trip.title}". It's back.`, error: true });
      }
    }, UNDO_MS);
    waiting.current.set(id, timer);
    setToast({
      text: `Deleted "${trip.title}"`,
      undo: () => {
        clearTimeout(waiting.current.get(id));
        waiting.current.delete(id);
        unhide(id);
        setToast(null);
      },
    });
  };

  const copyLink = async (trip) => {
    let { shareId } = trip;
    try {
      if (!shareId) {
        ({ shareId } = await setTripSharing(trip._id, true));
        patch(trip._id, { shareId });
      }
    } catch {
      setToast({ text: "Couldn't make a share link. Try again.", error: true });
      return;
    }
    const url = `${window.location.origin}/t/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setToast({ text: "Link copied. Anyone with it can read the trip, not your notes." });
    } catch {
      setToast({ text: url });
    }
  };

  const onAction = async (kind, trip) => {
    if (kind === "edit") navigate(`/trips/${trip._id}?edit=1`);
    else if (kind === "pack") navigate(`/trips/${trip._id}?view=packing`);
    else if (kind === "post") navigate(`/feed?trip=${trip._id}`);
    else if (kind === "again") navigate(againLink(trip));
    else if (kind === "dates") setPicking(trip);
    else if (kind === "delete") setAsking(trip);
    else if (kind === "share") copyLink(trip);
    else if (kind === "duplicate") {
      try {
        const copy = await saveTrip(copyOf(trip));
        setTrips((ts) => [copy.trip || copy, ...ts]);
        setToast({ text: `Copied, without dates. It's under Someday.` });
      } catch {
        setToast({ text: "Couldn't copy the trip. Try again.", error: true });
      }
    } else if (kind === "profile") {
      const show = !trip.showOnProfile;
      try {
        patch(trip._id, await setTripOnProfile(trip._id, show));
        const later = show && ["now", "ahead"].includes(phaseOf(trip));
        setToast({ text: !show ? "Taken off your profile" : later ? "On your profile once it's over" : "On your profile now" });
      } catch (err) {
        // A group trip someone else made needs its link on first (the server says whose)
        setToast({ text: errorText(err, "Couldn't change that. Try again."), error: true });
      }
    }
  };

  const saveDates = async (start) => {
    const updated = await updateTrip(picking._id, { startDate: start });
    patch(picking._id, updated.trip || updated);
    setToast({ text: "Dates saved. It's under Upcoming." });
  };

  // The simple offline page: text only, nothing that needs the internet
  if (copyFrom && Array.isArray(trips)) {
    return (
      <Layout>
        <OfflineTrips trips={trips} savedAt={copyFrom} />
        <LatestBar status={fresh.status} onShow={showLatest} onRetry={fresh.ask} />
      </Layout>
    );
  }

  let body;
  if (trips === null) body = <Loading />;
  else if (trips === "error") {
    body = (
      <div className="rounded-[22px] border border-dashed border-line px-6 py-12 text-center">
        <p className="font-display text-lg font-semibold">Couldn't load your trips</p>
        <p className="mt-1 text-sm text-text-2">Check your connection.</p>
        <AutoRetry name="my-trips" className="mt-4" onRetry={() => { setTrips(null); load(); }} />
      </div>
    );
  } else if (all.length === 0) body = <EmptyTrips />;
  else {
    body = (
      <>
        {featured && <NextUp trip={featured} then={then} packing={packing.get(featured._id)} onAction={onAction} />}

        <div className={`flex flex-wrap items-center gap-3 ${featured ? "mt-10" : ""}`}>
          <Tabs
            variant="pill"
            label="Trips by time"
            tabs={tabs}
            value={tab}
            onChange={(id) => setParam("tab", id, "")}
            className="-mx-5 w-[calc(100%+40px)] !flex-nowrap overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:px-0"
          />
          <div className="ml-auto flex w-full flex-wrap items-center gap-2 md:w-auto">
            <div className="w-full md:w-60">
              <Input icon={Search} type="search" aria-label="Search your trips" placeholder="Search trips or places" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select aria-label="Sort trips" value={sort} onChange={(e) => setSort(e.target.value)} className="min-w-0 flex-1 md:w-[170px] md:flex-none">
              {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Segmented label="Show as" className="w-[160px] shrink-0" options={VIEWS} value={view} onChange={(v) => setParam("view", v, "grid")} />
          </div>
        </div>

        <div className="mt-6">
          {view === "year" && <YearStrip trips={all.filter((t) => matches(t, q))} onDates={(t) => (t.mine === false ? navigate(`/trips/${t._id}`) : setPicking(t))} />}
          {list.length === 0 ? (
            <div className={view === "year" ? "mt-6" : ""}><TabEmpty tab={tab} q={q} /></div>
          ) : view === "year" ? (
            <ul aria-label="Trips" className="mt-6 divide-y divide-line">
              {list.map((t) => <TripRow key={t._id} trip={t} onAction={onAction} />)}
            </ul>
          ) : (
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((t) => <TripCard key={t._id} trip={t} packing={packing.get(t._id)} onAction={onAction} />)}
              {!q && tab !== "past" && <PlanTile />}
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <Layout>
      <div className={`${WIDE} pb-20`}>
        <header className="flex flex-col gap-4 pb-6 pt-8 sm:flex-row sm:items-end sm:justify-between sm:pt-10">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">My trips</h1>
            <p className="mt-1 text-text-2">
              {all.length
                ? `${plural(all.length, "trip")} · ${plural(countries, "country", "countries")} · ${days} days planned`
                : "Everything you plan is kept here."}
            </p>
          </div>
          <Button as={Link} to="/planner" icon={Plus} className="self-start sm:self-auto">Plan a new trip</Button>
        </header>
        {sharedCount > 0 && Array.isArray(trips) && (
          <Segmented
            label="Whose trips"
            className="mb-6 w-full max-w-[340px]"
            options={[
              { value: "mine", label: `Mine · ${everything.length - sharedCount}` },
              { value: "shared", label: `Shared with me · ${sharedCount}` },
            ]}
            value={whose}
            onChange={(v) => {
              const next = new URLSearchParams(params);
              if (v === "mine") next.delete("whose");
              else next.set("whose", v);
              next.delete("tab");
              setParams(next, { replace: true });
            }}
          />
        )}
        {whose === "shared" && all.length > 0 && (
          <p className="-mt-3 mb-6 text-sm text-text-2">Trips your groups share with you. Their makers keep them; you can open them, keep your own notes, or make your own copy.</p>
        )}
        {/* The loaded trips sharpen in where the outline was */}
        {Array.isArray(trips) ? <div className="handoff">{body}</div> : body}
      </div>

      <Toast toast={toast} onClose={closeToast} />
      {asking && (
        <ConfirmDialog
          title="Delete this trip?"
          body={`Its itinerary, notes and packing list go with it${asking.group?.name ? `, and it leaves ${asking.group.name} for everyone` : ""}. You'll have a few seconds to undo.`}
          confirmLabel="Delete trip"
          onConfirm={() => remove(asking)}
          onClose={() => setAsking(null)}
        />
      )}
      {picking && <PickDatesDialog trip={picking} onSave={saveDates} onClose={() => setPicking(null)} />}
    </Layout>
  );
}
