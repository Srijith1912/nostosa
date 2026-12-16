import { useState, useSyncExternalStore } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import Map, { Marker } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Archive, Bookmark, Lock, MapPin, Stamp as StampIcon } from "lucide-react";
import Layout from "../../components/Layout";
import { Avatar, Card, Chip, DuskScene, Segmented, Tabs, labelClasses } from "../../components/ui";
import { ARCHIVED_IDS, PERSON, POSTS, SAVED_IDS, TRIPS, VIEWER_INTERESTS, countriesSeen, isDone, yearOf } from "./profileMock";
import {
  EditDialog, Empty, HeaderActions, InterestChips, NextTrip, Note, PeopleDialog, PostPopup, PostRow, PostTile,
  Stamp, StampWall, TripCard,
} from "./profileParts";

// Dev-only Profile mockups at /mock/profile/a, /b, /c and /pick. Sample data, no
// login and no API. Delete this folder and its route once a layout is built.

const LAYOUTS = [
  { value: "pick", label: "My pick" },
  { value: "a", label: "Cover" },
  { value: "b", label: "Passport" },
  { value: "c", label: "Map" },
];
const VIEWS = [
  { value: "own", label: "You" },
  { value: "visitor", label: "Visitor" },
  { value: "new", label: "New" },
];
const NEW_PERSON = { ...PERSON, home: "", bio: "", interests: [], voyagers: 0, following: 0 };

const plural = (n, one, many) => (n === 1 ? one : many);

function useProfile(view) {
  const [now] = useState(() => Date.now());
  const [edited, setEdited] = useState(null);
  const [shown, setShown] = useState(() => TRIPS.filter((t) => t.shown).map((t) => t.id));
  const [followed, setFollowed] = useState(false);
  const [popup, setPopup] = useState(null); // { post } | { people } | { edit: true }
  const own = view !== "visitor";
  const fresh = view === "new";
  const person = edited || (fresh ? NEW_PERSON : PERSON);
  const all = fresh ? [] : TRIPS;
  // Visitors only get trips the owner put on their profile
  const trips = own ? all : all.filter((t) => shown.includes(t.id) && isDone(t, now));
  const posts = fresh ? [] : POSTS;
  return {
    now, own, fresh, person, trips, shown,
    posts: posts.filter((p) => !ARCHIVED_IDS.includes(p.id)),
    saved: posts.filter((p) => SAVED_IDS.includes(p.id)),
    archived: posts.filter((p) => ARCHIVED_IDS.includes(p.id)),
    next: own ? all.find((t) => !isDone(t, now)) : null,
    shared: own ? [] : person.interests.filter((i) => VIEWER_INTERESTS.includes(i)),
    voyagers: person.voyagers + (!own && followed ? 1 : 0),
    followed,
    follow: () => setFollowed((f) => !f),
    toggleShown: (id) => setShown((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    popup,
    open: setPopup,
    save: setEdited,
  };
}

function Shared({ p }) {
  if (p.shared.length === 0) return null;
  return <p className="text-sm text-text-2">You both travel for {p.shared.join(" and ").toLowerCase()}.</p>;
}

function PersonLine({ p, className = "" }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-sm ${className}`}>
      {p.person.home && <span className="inline-flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" className="text-coral" />{p.person.home}</span>}
      <span>Voyager since {p.person.since}</span>
    </p>
  );
}

function Bio({ p, className = "" }) {
  if (p.person.bio) return <p className={`max-w-[60ch] text-[15px] leading-relaxed text-text-2 ${className}`}>{p.person.bio}</p>;
  if (!p.own) return null;
  return (
    <button type="button" onClick={() => p.open({ edit: true })} className={`min-h-[44px] text-left text-sm font-semibold text-amber-soft light:text-amber-deep underline underline-offset-4 ${className}`}>
      Add a short bio and what you travel for
    </button>
  );
}

// The four numbers. People open a list; trips and posts jump to their tab.
function Stats({ p, onTab, className = "" }) {
  const cells = [
    { n: p.trips.length, label: plural(p.trips.length, "Trip", "Trips"), color: "amber", go: () => onTab("trips") },
    { n: p.posts.length, label: plural(p.posts.length, "Post", "Posts"), color: "sky", go: () => onTab("posts") },
    { n: p.voyagers, label: plural(p.voyagers, "Voyager", "Voyagers"), color: "blossom", go: () => p.open({ people: "Voyagers" }) },
    { n: p.person.following, label: "Following", color: "teal", go: () => p.open({ people: "Voyagers you follow" }) },
  ];
  return (
    <div className={`grid grid-cols-4 ${className}`}>
      {cells.map((c) => (
        <button key={c.label} type="button" onClick={c.go} className="min-h-[64px] px-1 py-3 text-center hover:bg-raised transition">
          <span className={`block font-display text-2xl font-semibold ${labelClasses(c.color).text}`}>{c.n}</span>
          <span className="block text-[13px] text-text-muted">{c.label}</span>
        </button>
      ))}
    </div>
  );
}

const tabsFor = (p, { stamps = false } = {}) => [
  { id: "posts", label: "Posts", count: p.posts.length },
  ...(p.own || p.trips.length ? [{ id: "trips", label: "Trips", count: p.trips.length }] : []),
  ...(stamps ? [{ id: "stamps", label: "Stamps", icon: StampIcon }] : []),
  ...(p.own
    ? [
        { id: "saved", label: "Saved", icon: Bookmark },
        { id: "archived", label: "Archived", icon: Lock },
      ]
    : []),
];

function TripGrid({ p }) {
  if (p.trips.length === 0) return <Empty title="No trips yet" body="Plan one and it shows up here." action={p.own ? "Plan a trip" : null} />;
  return (
    <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
      {p.trips.map((t) => (
        <TripCard key={t.id} trip={t} now={p.now} own={p.own} shown={p.shown.includes(t.id)} onToggleShown={() => p.toggleShown(t.id)} />
      ))}
    </div>
  );
}

const open = (p) => (post) => p.open({ post });

function Tiles({ p, posts, empty }) {
  if (posts.length === 0) return empty;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {posts.map((post) => <PostTile key={post.id} post={post} onOpen={open(p)} />)}
    </div>
  );
}

function Rows({ p, posts, empty }) {
  if (posts.length === 0) return empty;
  return (
    <div className="gap-4 sm:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
      {posts.map((post) => <PostRow key={post.id} post={post} onOpen={open(p)} />)}
    </div>
  );
}

function Panel({ p, tab, notes, rows = false }) {
  const Posts = rows ? Rows : Tiles;
  if (tab === "trips") {
    return (
      <>
        <Note on={notes && p.own} title="The eye switch" isNew>Each trip is private until you put it on your profile. Visitors then see it read-only, without your notes. Trips still to come never show to anyone else.</Note>
        <TripGrid p={p} />
      </>
    );
  }
  if (tab === "stamps") return <Card className="p-5 sm:p-8"><StampWall trips={p.trips} now={p.now} own={p.own} size={150} /></Card>;
  if (tab === "saved") return <Posts p={p} posts={p.saved} empty={<Empty title="Nothing saved yet" body="Press the bookmark on a post and it waits for you here." />} />;
  if (tab === "archived") {
    return (
      <>
        <p className="mb-4 inline-flex items-center gap-2 text-sm text-text-muted"><Archive size={16} aria-hidden="true" />Only you can see these.</p>
        <Posts p={p} posts={p.archived} empty={<Empty title="Nothing archived" body="Archive a post to hide it without deleting it." />} />
      </>
    );
  }
  return (
    <Posts
      p={p}
      posts={p.posts}
      empty={<Empty title="No posts yet" body={p.own ? "Share a photo or a thought from somewhere you've been." : "They haven't posted anything."} action={p.own ? "Write a post" : null} />}
    />
  );
}

// ---- A. Cover: the plan in the design spec ----
// With `stamps`, the same page plus a Stamps tab and a row of stamps (My pick).

function CoverLayout({ p, notes, stamps = false }) {
  const [tab, setTab] = useState("posts");
  const tabs = tabsFor(p, { stamps: false });
  const current = tabs.some((t) => t.id === tab) ? tab : "posts";
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 sm:px-8 py-6 sm:py-8">
      <Note on={notes} title="Cover">The dusk illustration, your photo over its edge, and your details. No upload needed for it to look finished.</Note>
      <Card as="section" aria-label="Profile" className="!rounded-[28px]">
        <div className="relative h-[120px] sm:h-[170px] overflow-hidden"><DuskScene className="absolute inset-x-0 -bottom-[70px] sm:-bottom-[95px] h-[300px] sm:h-[540px] w-full" /></div>
        <div className="px-5 sm:px-8 pb-6">
          <div className="relative -mt-9 sm:-mt-14 flex items-end justify-between gap-3">
            <Avatar name={p.person.name} seed={p.person.id} size={120} className="ring-[6px] ring-surface max-sm:!h-[92px] max-sm:!w-[92px] max-sm:!text-3xl" />
            <HeaderActions own={p.own} following={p.followed} onFollow={p.follow} onEdit={() => p.open({ edit: true })} />
          </div>
          <h1 className="mt-4 font-display text-[28px] sm:text-[34px] leading-tight font-semibold">{p.person.name}</h1>
          <PersonLine p={p} className="mt-1.5 text-text-muted" />
          <Bio p={p} className="mt-3" />
          <div className="mt-4 space-y-3"><InterestChips person={p.person} shared={p.shared} /><Shared p={p} /></div>
        </div>
        <Stats p={p} onTab={setTab} className="border-t border-line" />
      </Card>

      {stamps && (
        <div className="mt-5">
          <Note on={notes} title="Stamps" isNew>Every trip with dates becomes a stamp the day after it ends. They are drawn from the trip itself, so nothing to upload. The next trip waits as a dashed one that only you see.</Note>
          <Card as="section" aria-labelledby="stamps-title" className="p-5 sm:px-8">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="stamps-title" className="font-display text-lg font-semibold">Passport</h2>
              {countriesSeen(p.trips, p.now) > 0 && <p className="text-sm text-text-muted">{countriesSeen(p.trips, p.now)} {plural(countriesSeen(p.trips, p.now), "country", "countries")}</p>}
            </div>
            <StampWall trips={p.trips} now={p.now} own={p.own} size={128} className="mt-3 !gap-1 sm:!gap-3 justify-center sm:justify-start [&_li]:w-[30%] sm:[&_li]:w-auto" />
          </Card>
        </div>
      )}
      {!stamps && p.next && (
        <div className="mt-5">
          <Note on={notes} title="Next trip">Your nearest upcoming trip, with a countdown. Only on your own view.</Note>
          <NextTrip trip={p.next} now={p.now} />
        </div>
      )}

      <Tabs variant="pill" label="Profile sections" tabs={tabs} value={current} onChange={setTab} className="mt-7 mb-5" />
      <Panel p={p} tab={current} notes={notes} />
    </div>
  );
}

// ---- B. Passport: an open passport, then the journal ----

const mrz = (name) => {
  const [first, ...rest] = name.normalize("NFD").replace(/[^A-Za-z ]/g, "").toUpperCase().trim().split(/\s+/);
  return `P<NOSTOSA<${rest.join("<") || first}<<${rest.length ? first : ""}`.padEnd(40, "<").slice(0, 40);
};

function PassportLayout({ p, notes }) {
  const [tab, setTab] = useState("posts");
  const tabs = tabsFor(p);
  const current = tabs.some((t) => t.id === tab) ? tab : "posts";
  const field = (label, value) => (
    <div>
      <dt className="text-[13px] text-text-muted">{label}</dt>
      <dd className="text-[15px] font-semibold text-text">{value}</dd>
    </div>
  );
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-8 py-6 sm:py-10">
      <Note on={notes} title="The passport" isNew>The whole header is an open passport: who you are on the left, where you have been on the right. Stamps come from trips whose dates have passed.</Note>
      <section aria-label="Profile" className="grid overflow-hidden rounded-[28px] border border-line bg-surface lg:grid-cols-2">
        <div className="flex min-w-0 flex-col p-5 sm:p-8 lg:border-r border-b lg:border-b-0 border-dashed border-line">
          <div className="flex gap-5 sm:gap-7">
            <span className={`flex h-36 w-28 sm:h-44 sm:w-36 shrink-0 items-center justify-center rounded-xl font-display text-4xl font-bold ${labelClasses("blossom").solid}`}>SR</span>
            <div className="min-w-0">
              <h1 className="font-display text-[26px] sm:text-[32px] leading-tight font-semibold">{p.person.name}</h1>
              <dl className="mt-3 space-y-2">
                {p.person.home && field("Home", p.person.home)}
                {field("Voyager since", p.person.since)}
              </dl>
            </div>
          </div>
          <Bio p={p} className="mt-5" />
          <div className="mt-4 space-y-3"><InterestChips person={p.person} shared={p.shared} /><Shared p={p} /></div>
          <div className="mt-5"><HeaderActions own={p.own} following={p.followed} onFollow={p.follow} onEdit={() => p.open({ edit: true })} /></div>
          <p aria-hidden="true" className="mt-auto pt-6 overflow-hidden whitespace-nowrap font-mono text-[13px] tracking-[0.12em] text-text-muted">{mrz(p.person.name)}</p>
        </div>
        <div className="flex min-w-0 items-center justify-center bg-bg/40 p-5 sm:p-8">
          <StampWall trips={p.trips} now={p.now} own={p.own} size={156} className="justify-center !gap-1 sm:!gap-3 [&_li]:w-[46%] sm:[&_li]:w-auto" />
        </div>
      </section>
      <Card className="mt-4"><Stats p={p} onTab={setTab} /></Card>
      <div className="mx-auto max-w-[900px]">
        <Tabs variant="pill" label="Profile sections" tabs={tabs} value={current} onChange={setTab} className="mt-8 mb-5" />
        <Panel p={p} tab={current} notes={notes} rows />
      </div>
    </div>
  );
}

// ---- C. Map: the world first, then a journal by year ----

const watchTheme = (onChange) => {
  const seen = new MutationObserver(onChange);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => seen.disconnect();
};
const isLight = () => document.documentElement.classList.contains("light");

function WorldMap({ p, picked, onPick }) {
  const light = useSyncExternalStore(watchTheme, isLight);
  return (
    <Map
      initialViewState={{ longitude: 15, latitude: 38, zoom: window.innerWidth < 640 ? 0 : 1.15 }}
      mapStyle={`mapbox://styles/mapbox/${light ? "light" : "dark"}-v11`}
      mapboxAccessToken={import.meta.env.VITE_MAPBOX_TOKEN}
      projection={{ name: "mercator" }}
      scrollZoom={false}
      logoPosition="top-left"
      onLoad={({ target }) => {
        if (light) return;
        target.setPaintProperty("land", "background-color", "#262C47");
        target.setPaintProperty("water", "fill-color", "#151A2C");
      }}
      style={{ width: "100%", height: "100%" }}
    >
      {p.trips.map((t) => (
        <Marker key={t.id} longitude={t.lng} latitude={t.lat} style={{ zIndex: picked === t.id ? 2 : 1 }}>
          <button type="button" aria-label={`${t.place}, ${t.country}`} aria-pressed={picked === t.id} onClick={() => onPick(t.id)} className="group/pin flex min-h-[44px] flex-col items-center">
            <img src={t.photo} alt="" className={`h-11 w-11 rounded-full border-[3px] object-cover shadow-float transition group-hover/pin:scale-110 ${isDone(t, p.now) ? "border-teal" : "border-amber"} ${picked === t.id ? "scale-125" : ""}`} />
            <span className="mt-1.5 rounded-md bg-[#1A1F33]/85 px-1.5 py-0.5 text-[13px] font-semibold text-[#FFFFFF]">{t.place}</span>
          </button>
        </Marker>
      ))}
    </Map>
  );
}

function MapLayout({ p, notes }) {
  const [picked, setPicked] = useState(null);
  const [tab, setTab] = useState("journal");
  const trip = p.trips.find((t) => t.id === picked);
  const tabs = [{ id: "journal", label: "Journal" }, ...tabsFor(p).filter((t) => t.id !== "posts")];
  const current = tabs.some((t) => t.id === tab) ? tab : "journal";
  const entries = [
    ...p.posts.map((post) => ({ date: post.date, post })),
    ...p.trips.filter((t) => isDone(t, p.now)).map((t) => ({ date: t.ends, trip: t })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const years = [...new Set(entries.map((e) => yearOf(e.date)))];
  return (
    <div className="w-full">
      <div className="relative h-[300px] sm:h-[440px] bg-raised">
        <WorldMap p={p} picked={picked} onPick={(id) => setPicked((x) => (x === id ? null : id))} />
      </div>
      <div className="mx-auto grid w-full max-w-[1180px] gap-6 px-4 sm:px-8 pb-10 lg:grid-cols-[340px_1fr]">
        <aside className="relative z-10 mt-4 lg:-mt-16 space-y-4 self-start">
          <Note on={notes} title="The map" isNew>Pins are your trips: teal for done, amber for the next one (only you see that). Towns only, never exact places, so it doesn't show where you are now.</Note>
          <Card as="section" aria-label="Profile">
            <div className="p-5">
              <Avatar name={p.person.name} seed={p.person.id} size="lg" />
              <h1 className="mt-3 font-display text-[26px] leading-tight font-semibold">{p.person.name}</h1>
              <PersonLine p={p} className="mt-1.5 text-text-muted" />
              <Bio p={p} className="mt-3" />
              <div className="mt-4 space-y-3"><InterestChips person={p.person} shared={p.shared} /><Shared p={p} /></div>
              <div className="mt-5"><HeaderActions own={p.own} following={p.followed} onFollow={p.follow} onEdit={() => p.open({ edit: true })} /></div>
            </div>
            <Stats p={p} onTab={(t) => setTab(t === "posts" ? "journal" : t)} className="border-t border-line" />
          </Card>
          <NextTrip trip={p.next} now={p.now} />
        </aside>
        <div className="min-w-0 lg:pt-6">
          {trip && <div className="mb-5"><TripCard trip={trip} now={p.now} own={p.own} shown={p.shown.includes(trip.id)} onToggleShown={() => p.toggleShown(trip.id)} /></div>}
          <Tabs variant="pill" label="Profile sections" tabs={tabs} value={current} onChange={setTab} className="mb-5" />
          {current !== "journal" ? (
            <Panel p={p} tab={current} notes={notes} />
          ) : (
            <>
              <Note on={notes} title="Journal" isNew>Posts and finished trips in one line, newest first, split by year.</Note>
              {years.length === 0 && <Empty title="Your journal is empty" body="Posts and finished trips line up here by year." action={p.own ? "Write a post" : null} />}
              {years.map((y) => (
                <section key={y} aria-label={y} className="mb-8">
                  <h2 className="mb-3 font-display text-2xl font-semibold">{y}</h2>
                  <div className="space-y-4">
                    {entries.filter((e) => yearOf(e.date) === y).map((e) =>
                      e.post ? (
                        <PostRow key={e.post.id} post={e.post} onOpen={open(p)} />
                      ) : (
                        <div key={e.trip.id} className="flex items-center gap-4 rounded-card border border-dashed border-line px-4 py-2">
                          <Stamp trip={e.trip} size={84} />
                          <p className="text-[15px]"><span className="font-semibold">{e.trip.title}</span><span className="block text-[13px] text-text-muted">{e.trip.days} days in {e.trip.country}</span></p>
                        </div>
                      ),
                    )}
                  </div>
                </section>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProfileMockPage() {
  const { layout = "pick" } = useParams();
  const navigate = useNavigate();
  const [view, setView] = useState("own");
  const [notes, setNotes] = useState(false);
  const known = LAYOUTS.some((l) => l.value === layout);
  if (!known) return <Navigate to="/mock/profile/pick" replace />;
  return (
    <Layout>
      <div className="pb-32 sm:pb-24">
        <Mock key={view} layout={layout} view={view} notes={notes} />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur px-3 py-2">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Segmented className="w-full sm:w-[400px]" label="Layout" options={LAYOUTS} value={layout} onChange={(v) => navigate(`/mock/profile/${v}`)} />
          <Segmented className="w-[230px] sm:w-[270px]" label="Seen by" options={VIEWS} value={view} onChange={setView} />
          <Chip variant="filter" selected={notes} onClick={() => setNotes((n) => !n)}>Explain</Chip>
        </div>
      </div>
    </Layout>
  );
}

function Mock({ layout, view, notes }) {
  const p = useProfile(view);
  const popupPost = p.popup?.post;
  return (
    <>
      {layout === "pick" && <CoverLayout p={p} notes={notes} stamps />}
      {layout === "a" && <CoverLayout p={p} notes={notes} />}
      {layout === "b" && <PassportLayout p={p} notes={notes} />}
      {layout === "c" && <MapLayout p={p} notes={notes} />}
      {popupPost && <PostPopup post={popupPost} person={p.person} onClose={() => p.open(null)} />}
      {p.popup?.people && <PeopleDialog title={p.popup.people} onClose={() => p.open(null)} />}
      {p.popup?.edit && <EditDialog person={p.person} onSave={p.save} onClose={() => p.open(null)} />}
    </>
  );
}
