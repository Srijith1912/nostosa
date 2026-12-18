import { useCallback, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import Layout from "../../components/Layout";
import { Button, Chip, ConfirmDialog, Input, Segmented, Select, Tabs } from "../../components/ui";
import { ONE_TRIP, SORTS, TABS, TRIPS, featuredOf, inTab, matches, phaseOf, placeName, plural, sortTrips, statsOf } from "./tripsMock";
import {
  CountdownBanner, DreamCard, EmptyTrips, MemoryCard, NextUp, Note, PlanTile, Shelf, Toast, TripCard, TripRow, YearStrip,
} from "./tripsParts";

// Dev-only My trips mockups at /mock/trips (my pick), /a, /b and /c. Sample
// data, no login and no API. Delete this and its route once a layout is built.

const LAYOUTS = [
  { value: "pick", label: "My pick" },
  { value: "a", label: "Spec" },
  { value: "b", label: "Shelves" },
  { value: "c", label: "Year" },
];
const DATA = [
  { value: "many", label: "Many" },
  { value: "one", label: "One" },
  { value: "new", label: "New" },
];
const WIDE = "mx-auto w-full max-w-page px-5 sm:px-8";
const GRID = "grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3";

const SAYS = {
  open: "Opens the trip page",
  edit: "Opens the itinerary editor",
  dates: "Opens a date picker; with dates it moves to Upcoming",
  post: "Opens the post composer with this trip attached",
  again: "Opens the planner with the same choices filled in",
  pack: "Opens the trip on its packing list",
  share: "Copies the trip's public link",
};

function useTrips(data) {
  const [trips, setTrips] = useState(() => ({ many: TRIPS, one: ONE_TRIP, new: [] })[data]);
  const [toast, setToast] = useState(null);
  const [asking, setAsking] = useState(null); // a trip waiting for "Delete?" (layout A)
  const closeToast = useCallback(() => setToast(null), []);

  const remove = (trip) => {
    const before = trips;
    setTrips((all) => all.filter((t) => t.id !== trip.id));
    setToast({ text: `Deleted "${trip.title}"`, undo: () => { setTrips(before); setToast(null); } });
  };
  const act = (confirmDelete) => (kind, trip) => {
    if (kind === "delete") {
      if (confirmDelete) setAsking(trip);
      else remove(trip);
    } else if (kind === "duplicate") {
      const copy = { ...trip, id: `${trip.id}-${Date.now()}`, title: `${trip.title} (copy)`, start: null, shown: false, saved: new Date().toISOString().slice(0, 10) };
      setTrips((all) => [copy, ...all]);
      setToast({ text: "Copied, without dates. It's under No dates yet." });
    } else if (kind === "profile") {
      setTrips((all) => all.map((t) => (t.id === trip.id ? { ...t, shown: !t.shown } : t)));
      setToast({ text: trip.shown ? "Hidden from your profile" : phaseOf(trip) === "past" || phaseOf(trip) === "someday" ? "On your profile now" : "On your profile once it's over" });
    } else {
      setToast({ text: `${SAYS[kind]} (mockup)` });
    }
  };
  return { trips, toast, closeToast, act, asking, setAsking, remove };
}

function Header({ trips, notes, search }) {
  const { countries, days } = statsOf(trips);
  return (
    <header className="flex flex-col gap-4 pb-6 pt-8 sm:flex-row sm:items-end sm:justify-between sm:pt-10">
      <div>
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">My trips</h1>
        <p className="mt-1 text-text-2">
          {trips.length ? `${plural(trips.length, "trip")} · ${plural(countries, "country", "countries")} · ${days} days planned` : "Everything you plan is kept here."}
        </p>
        {notes}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {search}
        <Button icon={Plus} as={Link} to="/planner">Plan a new trip</Button>
      </div>
    </header>
  );
}

function SearchBox({ q, setQ, className = "" }) {
  return (
    <div className={className}>
      <Input icon={Search} type="search" aria-label="Search your trips" placeholder="Search trips or places" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  );
}

function TabEmpty({ tab, q }) {
  const text = q
    ? `Nothing matches "${q}".`
    : { upcoming: "Nothing coming up. Give a someday trip some dates, or plan a new one.", past: "No trips behind you yet. They move here the day after they end.", someday: "Every trip has dates. Trips without them wait here." }[tab];
  return <p className="rounded-[22px] border border-dashed border-line px-6 py-10 text-center text-text-2">{text}</p>;
}

// My pick and layout A share this: the feature card, tabs and a grid
function TabbedPage({ s, pick, notes }) {
  const [tab, setTab] = useState("upcoming");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("soonest");
  const [view, setView] = useState("grid");
  const act = s.act(!pick);
  const [featured, then] = featuredOf(s.trips);
  const tabs = TABS.map((t) => ({ ...t, count: inTab(s.trips, t.id).length }));
  // Opening on Upcoming with nothing there would look empty
  const shownTab = tabs.find((t) => t.id === tab).count || q ? tab : "all";
  const list = sortTrips(inTab(s.trips, shownTab), sort).filter((t) => matches(t, q));

  return (
    <div className={WIDE}>
      <Header
        trips={s.trips}
        notes={<Note on={notes && pick} title="A line about you" isNew>Trips, countries and days planned, the same numbers your profile uses.</Note>}
      />
      {featured && (
        <NextUp trip={featured} then={pick ? then : null} onAction={act} notes={notes && pick} />
      )}

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Tabs variant="pill" label="Trips by time" tabs={tabs} value={shownTab} onChange={setTab} className="-mx-5 w-[calc(100%+40px)] !flex-nowrap overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:px-0" />
        <div className="ml-auto flex w-full flex-wrap items-center gap-2 md:w-auto">
          <SearchBox q={q} setQ={setQ} className="w-full md:w-60" />
          {pick && (
            <>
              <Select aria-label="Sort trips" value={sort} onChange={(e) => setSort(e.target.value)} className="min-w-0 flex-1 md:w-[170px] md:flex-none">
                {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
              <Segmented
                label="Show as"
                className="w-[160px] shrink-0"
                options={[{ value: "grid", label: "Grid" }, { value: "year", label: "Year" }]}
                value={view}
                onChange={setView}
              />
            </>
          )}
        </div>
      </div>
      {pick && (
        <div className="mt-4">
          <Note on={notes} title="Each card ends with what fits its moment" isNew>Before a trip: how much is packed. No dates: a Pick dates button. Afterwards: a nudge to post a photo, then Plan it again.</Note>
          <Note on={notes} title="The ⋮ menu" isNew>Edit, Duplicate, Pick dates, Share link and Show on profile (the same switch as on your profile). Delete has Undo instead of a question.</Note>
        </div>
      )}

      <div className="mt-6">
        {pick && view === "year" ? (
          <>
            <YearStrip trips={s.trips.filter((t) => matches(t, q))} onPick={(t) => act("open", t)} onDates={(t) => act("dates", t)} notes={notes} />
            <ul className="mt-6 divide-y divide-line">{list.map((t) => <TripRow key={t.id} trip={t} onAction={act} />)}</ul>
          </>
        ) : list.length === 0 ? (
          <TabEmpty tab={shownTab} q={q} />
        ) : (
          <div className={GRID}>
            {list.map((t) => <TripCard key={t.id} trip={t} onAction={act} phaseAction={pick} />)}
            {!q && shownTab !== "past" && <PlanTile className={pick ? "" : "aspect-[16/10] min-h-0"} />}
          </div>
        )}
      </div>
    </div>
  );
}

function ShelvesPage({ s, notes }) {
  const [q, setQ] = useState("");
  const act = s.act(false);
  const found = sortTrips(s.trips.filter((t) => matches(t, q)), "soonest");
  const [featured] = featuredOf(s.trips);
  const by = (p) => found.filter((t) => p.includes(phaseOf(t)));
  const coming = by(["now", "ahead"]);
  const someday = by(["someday"]);
  const past = by(["past"]);
  return (
    <div className={WIDE}>
      <Header trips={s.trips} search={<SearchBox q={q} setQ={setQ} className="w-full sm:w-60" />} />
      {featured && !q && <CountdownBanner trip={featured} onAction={act} />}
      <Note on={notes} title="No tabs" isNew>Everything is on one page, in three shelves that scroll sideways. Good for up to about 20 trips; after that the shelves get long.</Note>
      {coming.length > 0 && (
        <Shelf title="Coming up" hint={plural(coming.length, "trip")}>
          {coming.map((t) => <div key={t.id} className="w-[300px] shrink-0 snap-start"><TripCard trip={t} onAction={act} /></div>)}
          {!q && <PlanTile className="w-[240px] shrink-0 snap-start" />}
        </Shelf>
      )}
      {someday.length > 0 && (
        <Shelf title="Someday" hint="No dates yet" notes={<Note on={notes} title="Dream trips">Lighter cards with a dashed edge: they're ideas, not plans. Pick dates moves one up to Coming up.</Note>}>
          {someday.map((t) => <DreamCard key={t.id} trip={t} onAction={act} />)}
        </Shelf>
      )}
      {past.length > 0 && (
        <Shelf title="Been there" hint={plural(past.length, "trip")} notes={<Note on={notes} title="Memories">Square photos, slightly faded. A trip you haven't posted about asks how it was.</Note>}>
          {past.map((t) => <MemoryCard key={t.id} trip={t} onAction={act} />)}
        </Shelf>
      )}
      {found.length === 0 && <div className="mt-8"><TabEmpty q={q} /></div>}
    </div>
  );
}

function YearPage({ s, notes }) {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const act = s.act(false);
  const tabs = TABS.map((t) => ({ ...t, count: inTab(s.trips, t.id).length }));
  const list = sortTrips(inTab(s.trips, tab), "soonest").filter((t) => matches(t, q));
  const [featured] = featuredOf(s.trips);
  return (
    <div className={WIDE}>
      <Header trips={s.trips} />
      {featured && (
        <p className="mb-4 text-text-2">
          {phaseOf(featured) === "now" ? "You're in " : "Next: "}
          <button type="button" onClick={() => act("open", featured)} className="min-h-[44px] font-semibold text-text underline underline-offset-4">{placeName(featured.destination)}</button>
        </p>
      )}
      <YearStrip trips={s.trips} onPick={(t) => act("open", t)} onDates={(t) => act("dates", t)} notes={notes} />
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Tabs variant="pill" label="Trips by time" tabs={tabs} value={tab} onChange={setTab} />
        <SearchBox q={q} setQ={setQ} className="ml-auto w-full md:w-60" />
      </div>
      <Note on={notes} title="A list, not a grid">Small photos and one line each: quick to scan with many trips, but less inviting than big photos.</Note>
      {list.length ? <ul className="mt-4 divide-y divide-line">{list.map((t) => <TripRow key={t.id} trip={t} onAction={act} />)}</ul> : <div className="mt-4"><TabEmpty tab={tab} q={q} /></div>}
    </div>
  );
}

function Mock({ layout, data, notes }) {
  const s = useTrips(data);
  let page;
  if (s.trips.length === 0 && data === "new") page = <div className={`${WIDE} pt-10`}><Header trips={[]} /><EmptyTrips /></div>;
  else if (layout === "b") page = <ShelvesPage s={s} notes={notes} />;
  else if (layout === "c") page = <YearPage s={s} notes={notes} />;
  else page = <TabbedPage s={s} pick={layout === "pick"} notes={notes} />;
  return (
    <>
      {page}
      <Toast toast={s.toast} onClose={s.closeToast} />
      {s.asking && (
        <ConfirmDialog
          title="Delete this trip?"
          body="Its itinerary, notes and packing list go with it."
          confirmLabel="Delete trip"
          onConfirm={() => s.remove(s.asking)}
          onClose={() => s.setAsking(null)}
        />
      )}
    </>
  );
}

export default function TripsMockPage() {
  const { layout = "pick" } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState("many");
  const [notes, setNotes] = useState(false);
  if (!LAYOUTS.some((l) => l.value === layout)) return <Navigate to="/mock/trips" replace />;
  return (
    <Layout>
      <div className="pb-40 sm:pb-28">
        <Mock key={`${layout}-${data}`} layout={layout} data={data} notes={notes} />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-3 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Segmented className="w-full sm:w-[400px]" label="Layout" options={LAYOUTS} value={layout} onChange={(v) => navigate(v === "pick" ? "/mock/trips" : `/mock/trips/${v}`)} />
          <Segmented className="w-[230px] sm:w-[260px]" label="Trips" options={DATA} value={data} onChange={setData} />
          <Chip variant="filter" selected={notes} onClick={() => setNotes((n) => !n)}>Explain</Chip>
        </div>
      </div>
    </Layout>
  );
}
