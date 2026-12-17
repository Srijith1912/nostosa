import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Bookmark, Eye, Heart, Images, Link2, Lock, MapPin, MessageCircle, X } from "lucide-react";
import Layout from "../../components/Layout";
import { Avatar, Button, Chip, Dialog, Segmented, Tabs, labelClasses } from "../../components/ui";
import PhotoCarousel from "../../components/feed/PhotoCarousel";
import ProfileMap from "./ProfileMap";
import { EditDialog, Empty, HeaderActions, InterestChips, Note, PeopleDialog, Stamp } from "./profileParts";
import {
  ARCHIVED_IDS, COMMENTS, IDEAS, PERSON, POSTS, POST_PLACES, SAVED_IDS, TEXT_POSTS, TRIPS, VIEWER_INTERESTS,
  countriesSeen, dayMonth, daysUntil, isDone, monthYear, yearOf,
} from "./profileMock";

// Round 2 of the Profile mockups (/mock/profile/v2, dev only): the map is the
// cover, and the page is laid out openly instead of in cards.

const VIEWS = [
  { value: "own", label: "You" },
  { value: "visitor", label: "Visitor" },
  { value: "new", label: "New" },
];
const MAPS = [
  { value: "globe", label: "Globe" },
  { value: "flat", label: "Flat" },
];
const NEW_PERSON = { ...PERSON, home: "", bio: "", interests: [], voyagers: 0, following: 0 };
const ALL_POSTS = [...POSTS, ...TEXT_POSTS].sort((a, b) => b.date.localeCompare(a.date));

// Text posts take turns through the label colours, so they hold their own
// next to the photos.
const TEXT_COLORS = ["violet", "coral", "teal", "amber"];
const TEXT_IDS = ALL_POSTS.filter((p) => !p.photos.length).map((p) => p.id);
const textColor = (post) => TEXT_COLORS[Math.max(0, TEXT_IDS.indexOf(post.id)) % TEXT_COLORS.length];

const placeName = (place) => place.split(",")[0];
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Everywhere the profile can show on the map: trips first, then places that
// only have posts.
function stopsFor(trips, posts, now) {
  const fromTrips = trips.map((t) => ({
    id: t.id, kind: isDone(t, now) ? "done" : "next", name: t.place, country: t.country, lat: t.lat, lng: t.lng,
    photo: t.photo, trip: t, posts: posts.filter((p) => placeName(p.place) === t.place),
  }));
  const known = new Set(fromTrips.map((s) => s.name));
  const fromPosts = posts
    .filter((p) => p.photos.length && !known.has(placeName(p.place)) && POST_PLACES[placeName(p.place)])
    .map((p) => ({
      id: `place-${p.id}`, kind: "post", name: placeName(p.place), country: p.place.split(", ")[1], ...POST_PLACES[placeName(p.place)],
      photo: p.photos[0], posts: posts.filter((x) => x.place === p.place),
    }));
  return [...fromTrips, ...fromPosts];
}

// ---- Posts ----

function Tile({ post, onOpen }) {
  const photo = post.photos[0];
  const color = labelClasses(textColor(post));
  return (
    <button
      type="button"
      onClick={(e) => {
        // The popup takes the photo's own shape, read from the one already here
        const img = e.currentTarget.querySelector("img");
        onOpen(post, img?.naturalWidth ? img.naturalWidth / img.naturalHeight : 1);
      }}
      aria-label={`Open post: ${post.caption}`}
      className="group/tile relative block aspect-square w-full overflow-hidden rounded-[22px] bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {photo ? (
        <>
          <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/tile:scale-[1.05]" />
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0D1020]/80 to-transparent" />
          {post.photos.length > 1 && <Images size={20} aria-hidden="true" className="absolute right-3.5 top-3.5 text-[#FFFFFF] drop-shadow" />}
        </>
      ) : (
        <span className={`absolute inset-0 p-4 sm:p-5 transition group-hover/tile:brightness-110 ${color.tint}`}>
          <span className="line-clamp-5 font-display text-[15px] font-semibold leading-snug sm:line-clamp-6 sm:text-xl sm:leading-snug">{post.caption}</span>
        </span>
      )}
      <span className={`absolute inset-x-4 bottom-3.5 flex items-center gap-3 text-[13px] font-semibold ${photo ? "text-[#FFFFFF]" : color.text}`}>
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <MapPin size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate">{post.place}</span>
        </span>
        <span className="flex items-center gap-2.5 transition sm:translate-y-1 sm:opacity-0 group-hover/tile:translate-y-0 group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100">
          <span className="flex items-center gap-1"><Heart size={14} aria-hidden="true" />{post.likes}</span>
          <span className="hidden items-center gap-1 sm:flex"><MessageCircle size={14} aria-hidden="true" />{post.comments}</span>
        </span>
      </span>
    </button>
  );
}

const watchSize = (cb) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const readSize = () => `${window.innerWidth}x${window.innerHeight}`;
const SIDE = 380;

// The popup is cut to the photo: its height comes from the screen, its width
// from the photo's shape. So the photo fills its side with nothing to pad.
// Only extreme shapes (very long or very tall) are trimmed a little.
function photoBox(size, ratio) {
  const [w, h] = size.split("x").map(Number);
  if (w < 900) {
    const height = Math.min(w / ratio, h * 0.62);
    return { stacked: true, height };
  }
  const maxW = Math.min(w - 48, 1480) - SIDE;
  let height = Math.min(h * 0.88, 820);
  let width = height * ratio;
  if (width > maxW) {
    width = maxW;
    height = Math.max(width / ratio, 460);
  }
  return { stacked: false, height, width: Math.max(width, 400) };
}

function PostPopup({ post, ratio, person, notes, onClose, onPlace }) {
  const size = useSyncExternalStore(watchSize, readSize);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState(COMMENTS);
  const [text, setText] = useState("");
  const photo = post.photos.length > 0;
  const box = photoBox(size, photo ? ratio : 1);
  const color = labelClasses(textColor(post));
  const pane = box.stacked ? { height: photo ? box.height : undefined } : { width: photo ? box.width : 480, height: photo ? box.height : 560 };
  const act = "inline-flex min-h-[44px] items-center gap-2 rounded-full px-2.5 text-sm font-semibold transition hover:bg-raised";
  return (
    <Dialog label="Post" onClose={onClose} className="!max-w-none min-[900px]:!w-auto min-[900px]:!max-h-none min-[900px]:!overflow-hidden min-[900px]:flex">
      {photo ? (
        <div style={pane} className="shrink-0 [&_img]:!transform-none">
          <PhotoCarousel photos={post.photos} label={post.place} className="h-full w-full" />
        </div>
      ) : (
        <div style={pane} className={`flex shrink-0 items-center p-7 pt-16 sm:p-10 ${color.tint}`}>
          <p className="font-display text-2xl font-semibold leading-snug sm:text-[32px] sm:leading-[1.25]">{post.caption}</p>
        </div>
      )}
      <div style={box.stacked ? undefined : { width: SIDE, height: pane.height }} className="flex min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-5">
          <Note on={notes} title="The photo sets the size" isNew>The popup takes the shape of the photo, so it fills its side edge to edge. Wide photos get a wide popup, tall ones a tall popup. With several photos, the first one sets the shape.</Note>
          <div className="flex items-center gap-3 pr-12">
            <Avatar name={person.name} seed={person.id} size={44} />
            <span>
              <span className="block text-[15px] font-semibold">{person.name}</span>
              <span className="block text-[13px] text-text-muted">{dayMonth(post.date)}, {yearOf(post.date)}</span>
            </span>
          </div>
          {photo && <p className="mt-4 text-[15px] leading-relaxed">{post.caption}</p>}
          <button type="button" onClick={() => onPlace(post)} className={`mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4 ${labelClasses("coral").text}`}>
            <MapPin size={16} aria-hidden="true" />{post.place}
          </button>
          <div className="mt-1 -mx-2.5 flex items-center gap-1 text-text-2">
            <button type="button" aria-pressed={liked} aria-label="Like" onClick={() => setLiked((l) => !l)} className={`${act} ${liked ? labelClasses("blossom").text : ""}`}><Heart size={20} fill={liked ? "currentColor" : "none"} aria-hidden="true" />{post.likes + (liked ? 1 : 0)}</button>
            <span className={act.replace("hover:bg-raised", "")}><MessageCircle size={20} aria-hidden="true" />{comments.length}</span>
            <button type="button" aria-label="Copy a link to this post" className={act}><Link2 size={20} aria-hidden="true" /></button>
            <button type="button" aria-label="Save post" className={`${act} ml-auto`}><Bookmark size={20} aria-hidden="true" /></button>
          </div>
          <ul aria-label="Comments" className="mt-4 space-y-4 border-t border-line-soft pt-4">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-2.5">
                <Avatar name={c.name} seed={c.id} size={30} />
                <p className="text-sm leading-relaxed"><span className="font-semibold">{c.name}</span> <span className="text-text-2">{c.text}</span></p>
              </li>
            ))}
          </ul>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setComments((all) => [...all, { id: `c${all.length}`, name: "You", text: text.trim() }]);
            setText("");
          }}
          className="flex gap-2 border-t border-line-soft bg-surface p-4 max-[899px]:sticky max-[899px]:bottom-0"
        >
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Add a comment" placeholder="Add a comment…" className="h-11 min-w-0 flex-1 rounded-full border border-line bg-bg px-4 text-[15px] placeholder:text-text-muted focus:border-accent focus:outline-none" />
          <Button type="submit" variant="secondary" disabled={!text.trim()}>Post</Button>
        </form>
      </div>
    </Dialog>
  );
}

// ---- Trips ----

function ShowSwitch({ trip, on, done, onToggle }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`Show ${trip.title} on your profile`} onClick={onToggle} className="group/sw mt-1 flex min-h-[44px] w-full items-center gap-3 text-left">
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-teal" : "bg-line"}`}>
        <span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-[#FFFFFF] shadow transition-transform ${on ? "translate-x-4" : ""}`} />
      </span>
      <span className="text-[13px] font-semibold text-text-2 group-hover/sw:text-text">
        {!on ? "Only you can see this" : done ? "On your profile" : `Shows after ${dayMonth(trip.ends)}, once you're back`}
      </span>
    </button>
  );
}

function TripTile({ trip, p }) {
  const done = isDone(trip, p.now);
  return (
    <div>
      <button type="button" aria-label={`Open ${trip.title}`} className="group/trip relative block aspect-[4/3] w-full overflow-hidden rounded-[22px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <img src={trip.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/trip:scale-[1.05]" />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0D1020]/85 to-transparent" />
        {!done && <Chip variant="label" color="amber" className="absolute left-3.5 top-3.5">In {count(daysUntil(trip, p.now), "day", "days")}</Chip>}
        <span className="absolute inset-x-4 bottom-3.5 text-[#FFFFFF]">
          <span className="block font-display text-lg font-semibold leading-snug">{trip.title}</span>
          <span className="block text-[13px]">{monthYear(trip.starts)}, {count(trip.days, "day", "days")}</span>
        </span>
      </button>
      {p.own && <ShowSwitch trip={trip} done={done} on={p.shown.includes(trip.id)} onToggle={() => p.toggleShown(trip.id)} />}
    </div>
  );
}

// ---- The page ----

function useProfile(view) {
  const [now] = useState(() => Date.now());
  const [edited, setEdited] = useState(null);
  const [shown, setShown] = useState(() => TRIPS.filter((t) => t.shown).map((t) => t.id));
  const [followed, setFollowed] = useState(false);
  const own = view !== "visitor";
  const fresh = view === "new";
  const person = edited || (fresh ? NEW_PERSON : PERSON);
  const trips = useMemo(() => (fresh ? [] : own ? TRIPS : TRIPS.filter((t) => shown.includes(t.id) && isDone(t, now))), [fresh, own, shown, now]);
  const posts = useMemo(() => (fresh ? [] : ALL_POSTS.filter((x) => !ARCHIVED_IDS.includes(x.id))), [fresh]);
  const stops = useMemo(() => stopsFor(trips, posts, now), [trips, posts, now]);
  return {
    now, own, fresh, person, trips, posts, stops, shown, followed,
    saved: fresh ? [] : ALL_POSTS.filter((x) => SAVED_IDS.includes(x.id)),
    archived: fresh ? [] : ALL_POSTS.filter((x) => ARCHIVED_IDS.includes(x.id)),
    next: own ? trips.find((t) => !isDone(t, now)) : null,
    shared: own ? [] : person.interests.filter((i) => VIEWER_INTERESTS.includes(i)),
    voyagers: person.voyagers + (!own && followed ? 1 : 0),
    follow: () => setFollowed((f) => !f),
    toggleShown: (id) => setShown((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    save: setEdited,
  };
}

function Page({ view, globe, motion, notes }) {
  const p = useProfile(view);
  const [tab, setTab] = useState("posts");
  const [place, setPlace] = useState(null); // only posts from here
  const [selected, setSelected] = useState(null);
  const [popup, setPopup] = useState(null);
  const top = useRef(null);
  const tabsRef = useRef(null);
  const { person } = p;

  const glide = (el, block = "start") => el?.scrollIntoView({ behavior: motion ? "smooth" : "auto", block });
  const goTab = (t) => {
    setTab(t);
    setPlace(null);
    glide(tabsRef.current);
  };
  const showOnMap = (stop) => {
    if (!stop) return;
    setSelected(stop);
    glide(top.current);
  };
  const tabs = [
    { id: "posts", label: "Posts", count: p.posts.length },
    ...(p.own || p.trips.length ? [{ id: "trips", label: "Trips", count: p.trips.length }] : []),
    ...(p.own ? [{ id: "saved", label: "Saved", icon: Bookmark }, { id: "archived", label: "Archived", icon: Lock }] : []),
  ];
  const stats = [
    { n: p.trips.length, label: p.trips.length === 1 ? "trip" : "trips", color: "amber", tab: "trips" },
    { n: p.posts.length, label: p.posts.length === 1 ? "post" : "posts", color: "sky", tab: "posts" },
    { n: p.voyagers, label: p.voyagers === 1 ? "Voyager" : "Voyagers", color: "blossom", people: "Voyagers" },
    { n: person.following, label: "following", color: "teal", people: "Voyagers you follow" },
  ];
  const stamps = p.trips.filter((t) => isDone(t, p.now));
  const list = tab === "saved" ? p.saved : tab === "archived" ? p.archived : place ? p.posts.filter((x) => placeName(x.place) === place) : p.posts;
  const empty = {
    posts: <Empty title="No posts yet" body={p.own ? "Share a photo or a thought from somewhere you've been." : "Nothing here yet."} action={p.own ? "Write a post" : null} />,
    saved: <Empty title="Nothing saved yet" body="Press the bookmark on a post and it waits for you here." />,
    archived: <Empty title="Nothing archived" body="Archive a post to hide it without deleting it." />,
  };
  const wide = "mx-auto w-full max-w-page px-5 sm:px-8";

  return (
    <>
      <div ref={top} className="scroll-mt-20">
        <ProfileMap
          stops={p.stops}
          ideas={IDEAS}
          selected={selected}
          onSelect={setSelected}
          onShowPosts={(s) => {
            setTab("posts");
            setPlace(s.name);
            glide(tabsRef.current);
          }}
          own={p.own}
          globe={globe}
          motion={motion}
        />
      </div>

      <div className={`${wide} relative`}>
        {/* Who */}
        <section aria-label="Profile" className="relative z-10 -mt-10 sm:-mt-16">
          <Note on={notes} title="The map cover" isNew>Drag it, spin it, or click a photo pin to fly there. Amber dots are places to discover; any country or city name can be clicked too. Pins are towns, never exact spots. Teal ring: been there. Amber ring: next trip, only you see it. Blue ring: posts only.</Note>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <Avatar name={person.name} seed={person.id} size={120} className="ring-[6px] ring-bg sm:!h-[136px] sm:!w-[136px]" />
            <div className="min-w-0 flex-1 basis-[260px] sm:pb-1">
              <h1 className="font-display text-[36px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-[52px]">{person.name}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-muted">
                {person.home && <span className="inline-flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" className="text-coral" />{person.home}</span>}
                <span>Voyager since {person.since}</span>
              </p>
            </div>
            <div className="sm:pb-2"><HeaderActions own={p.own} following={p.followed} onFollow={p.follow} onEdit={() => setPopup({ edit: true })} /></div>
          </div>

          <div className="mt-6 grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
            <div className="space-y-4">
              {person.bio ? (
                <p className="max-w-[58ch] text-[17px] leading-relaxed text-text-2">{person.bio}</p>
              ) : (
                p.own && <button type="button" onClick={() => setPopup({ edit: true })} className={`min-h-[44px] font-semibold underline underline-offset-4 ${labelClasses("amber").text}`}>Add a short bio and what you travel for</button>
              )}
              <InterestChips person={person} shared={p.shared} />
              {p.shared.length > 0 && <p className="text-sm text-text-2">You both travel for {p.shared.join(" and ").toLowerCase()}.</p>}
            </div>
            <div className="-mx-3 flex flex-wrap sm:gap-x-3">
              {stats.map((s) => (
                <button key={s.label} type="button" onClick={() => (s.tab ? goTab(s.tab) : setPopup({ people: s.people }))} className="min-h-[44px] flex-1 rounded-2xl px-3 py-1 text-left transition hover:bg-surface">
                  <span className={`block font-display text-[30px] font-semibold leading-none sm:text-[38px] ${labelClasses(s.color).text}`}>{s.n}</span>
                  <span className="mt-1.5 block text-[13px] text-text-muted">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* What's next, and the small passport */}
        {(p.next || stamps.length > 0 || p.fresh) && (
          <div className="mt-10 grid items-center gap-x-14 gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
            {p.next && (
              <section aria-label="Next trip">
                <Note on={notes} title="Next trip">Your nearest upcoming trip. Nobody else sees it.</Note>
                <button type="button" onClick={() => showOnMap(p.stops.find((s) => s.id === p.next.id))} className="group/next flex items-center gap-4 text-left">
                  <span className="relative h-24 w-32 shrink-0 overflow-hidden rounded-[18px] sm:h-28 sm:w-44">
                    <img src={p.next.photo} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover/next:scale-[1.05]" />
                  </span>
                  <span>
                    <span className={`block text-sm font-semibold ${labelClasses("amber").text}`}>Next trip, in {count(daysUntil(p.next, p.now), "day", "days")}</span>
                    <span className="mt-1 block font-display text-xl font-semibold leading-snug sm:text-2xl">{p.next.title}</span>
                    <span className="mt-1 flex items-center gap-1.5 text-[13px] text-text-muted">{dayMonth(p.next.starts)} to {dayMonth(p.next.ends)}<ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover/next:translate-x-1" /></span>
                  </span>
                </button>
              </section>
            )}
            {stamps.length > 0 ? (
              <section aria-label="Passport stamps" className="min-w-0">
                <Note on={notes} title="Small passport">One stamp per finished trip, straight on the page. Click one and the map flies there.</Note>
                <ul className="-my-2 flex items-center gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2 lg:justify-end">
                  {stamps.map((t, i) => (
                    <li key={t.id} className="shrink-0">
                      <button type="button" onClick={() => showOnMap(p.stops.find((s) => s.id === t.id))} aria-label={`Show ${t.place} on the map`} className="group/stamp block rounded-2xl p-1 transition-transform duration-300 hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                        <Stamp trip={t} index={i} size={88} />
                      </button>
                    </li>
                  ))}
                  <li className="shrink-0 pl-3 text-[13px] leading-tight text-text-muted"><b className="block font-display text-xl text-text">{countriesSeen(p.trips, p.now)}</b>{countriesSeen(p.trips, p.now) === 1 ? "country" : "countries"}</li>
                </ul>
              </section>
            ) : (
              p.fresh && (
                <p className="flex flex-wrap items-center gap-x-4 gap-y-3 text-text-2"><span>Your map is empty for now. Spin the globe, or pick an amber dot to plan your first trip.</span><Button>Plan a trip</Button></p>
              )
            )}
          </div>
        )}

        {/* Posts and trips */}
        <div ref={tabsRef} className="scroll-mt-24 pb-12 pt-12">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Tabs variant="pill" label="Profile sections" tabs={tabs} value={tab} onChange={(t) => { setTab(t); setPlace(null); }} />
            {place && tab === "posts" && (
              <Chip variant="filter" selected onClick={() => setPlace(null)} aria-label={`Showing posts from ${place}. Show all`}>From {place}<X size={16} aria-hidden="true" /></Chip>
            )}
          </div>
          {tab === "trips" ? (
            <>
              {p.own && p.trips.length > 0 && (
                <p className="mb-5 flex max-w-[75ch] items-start gap-2.5 text-sm leading-relaxed text-text-2">
                  <Eye size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-teal" />
                  Trips are private until you switch them on. Others then see the trip and its pin, never your notes, and only after you're back.
                </p>
              )}
              {p.trips.length ? (
                <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{p.trips.map((t) => <TripTile key={t.id} trip={t} p={p} />)}</div>
              ) : (
                <Empty title="No trips yet" body="Plan one and it shows up here." action="Plan a trip" />
              )}
            </>
          ) : list.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {list.map((post) => <Tile key={post.id} post={post} onOpen={(x, ratio) => setPopup({ post: x, ratio })} />)}
            </div>
          ) : (
            empty[tab]
          )}
        </div>
      </div>

      {popup?.post && (
        <PostPopup
          post={popup.post}
          ratio={popup.ratio}
          person={person}
          notes={notes}
          onClose={() => setPopup(null)}
          onPlace={(post) => {
            setPopup(null);
            showOnMap(p.stops.find((s) => s.name === placeName(post.place)));
          }}
        />
      )}
      {popup?.people && <PeopleDialog title={popup.people} onClose={() => setPopup(null)} />}
      {popup?.edit && <EditDialog person={person} onSave={p.save} onClose={() => setPopup(null)} />}
    </>
  );
}

export default function ProfileV2Mock() {
  const [view, setView] = useState("own");
  const [map, setMap] = useState("globe");
  const [motion, setMotion] = useState(true);
  const [notes, setNotes] = useState(false);
  return (
    <Layout>
      <div className="pb-28 sm:pb-16"><Page key={view} view={view} globe={map === "globe"} motion={motion} notes={notes} /></div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-3 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-2 gap-y-2 sm:gap-x-4">
          <Segmented className="w-[126px] sm:w-[160px]" label="Map" options={MAPS} value={map} onChange={setMap} />
          <Segmented className="w-[215px] sm:w-[250px]" label="Seen by" options={VIEWS} value={view} onChange={setView} />
          <Chip variant="filter" selected={motion} onClick={() => setMotion((m) => !m)}>Motion</Chip>
          <Chip variant="filter" selected={notes} onClick={() => setNotes((n) => !n)}>Explain</Chip>
        </div>
      </div>
    </Layout>
  );
}
