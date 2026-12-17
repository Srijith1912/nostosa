import { useId, useState } from "react";
import { Camera, Check, Eye, EyeOff, Heart, Images, MapPin, MessageCircle, Pencil, Plus, Route, Settings, UserPlus } from "lucide-react";
import { Avatar, Button, Card, Chip, Dialog, Field, Input, labelClasses } from "../../components/ui";
import PhotoCarousel from "../../components/feed/PhotoCarousel";
import { INTERESTS } from "../../utils/tripOptions";
import { VOYAGERS, dayMonth, daysUntil, isDone, monthYear, yearOf } from "./profileMock";

// Building blocks for the Profile mockups. They react like the real thing, but
// every change lives in the page only and resets on reload.

const interestColor = (name) => INTERESTS.find((i) => i.value === name)?.color;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "Explain" mode: what a block is for, and where its data comes from
export function Note({ on, title, isNew = false, children }) {
  if (!on) return null;
  return (
    <div className="mb-2 rounded-xl border border-dashed border-violet bg-violet/[0.12] px-3 py-2 text-[13px] leading-snug text-violet-soft light:text-violet-deep">
      <span className="font-bold">{title}</span>
      {isNew && <span className="ml-2 rounded-full bg-violet px-2 py-0.5 text-[13px] font-bold text-violet-ink">New</span>}
      <span className="block">{children}</span>
    </div>
  );
}

export function InterestChips({ person, shared = [] }) {
  if (person.interests.length === 0) return null;
  return (
    <ul aria-label="Travel interests" className="flex flex-wrap gap-2">
      {person.interests.map((i) => (
        <li key={i}>
          <Chip color={interestColor(i)} icon={shared.includes(i) ? Check : undefined}>{i}</Chip>
        </li>
      ))}
    </ul>
  );
}

export function HeaderActions({ own, following, onFollow, onEdit, light = false }) {
  if (own) {
    return (
      <div className="flex gap-2">
        <Button variant={light ? "light" : "secondary"} icon={Pencil} onClick={onEdit}>Edit profile</Button>
        <Button variant={light ? "light" : "secondary"} iconOnly icon={Settings} aria-label="Settings" />
      </div>
    );
  }
  return (
    <Button variant={following ? "secondary" : "primary"} icon={following ? Check : UserPlus} onClick={onFollow} aria-pressed={following}>
      {following ? "Following" : "Follow"}
    </Button>
  );
}

// A post as a square. Photo posts show the photo; text posts show the words.
export function PostTile({ post, onOpen }) {
  const color = labelClasses(post.photos.length ? "sky" : "violet");
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      aria-label={`Open post: ${post.caption}`}
      className="group/tile relative block w-full aspect-square overflow-hidden rounded-card border border-line bg-surface text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {post.photos.length > 0 ? (
        <>
          <img src={post.photos[0]} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover/tile:scale-[1.04]" />
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0D1020]/80 to-transparent" />
          {post.photos.length > 1 && (
            <Images size={20} aria-hidden="true" className="absolute right-3 top-3 text-[#FFFFFF] drop-shadow" />
          )}
        </>
      ) : (
        <span className={`absolute inset-0 p-3.5 sm:p-4 ${color.tint}`}>
          <span className="font-display text-[15px] sm:text-lg leading-snug font-semibold line-clamp-5 sm:line-clamp-6">{post.caption}</span>
        </span>
      )}
      <span className={`absolute left-3.5 right-3.5 bottom-3 flex items-center gap-3 text-[13px] font-semibold ${post.photos.length ? "text-[#FFFFFF]" : color.text}`}>
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <MapPin size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate">{post.place}</span>
        </span>
        <span className="flex items-center gap-1 sm:opacity-0 group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100 transition">
          <Heart size={14} aria-hidden="true" /> {post.likes}
        </span>
      </span>
    </button>
  );
}

// A post with its words, for layouts B and C
export function PostRow({ post, onOpen }) {
  return (
    <button type="button" onClick={() => onOpen(post)} className="group/row block w-full overflow-hidden rounded-card border border-line bg-surface text-left hover:bg-raised transition">
      {post.photos.length > 0 && (
        <span className="relative block aspect-[16/10] overflow-hidden bg-raised">
          <img src={post.photos[0]} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/row:scale-[1.03]" />
          {post.photos.length > 1 && <Images size={20} aria-hidden="true" className="absolute right-3 top-3 text-[#FFFFFF] drop-shadow" />}
        </span>
      )}
      <span className="block p-4">
        <span className="block text-[15px] leading-relaxed text-text">{post.caption}</span>
        <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-text-muted">
          <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden="true" />{post.place}</span>
          <span className="inline-flex items-center gap-1"><Heart size={14} aria-hidden="true" />{post.likes}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle size={14} aria-hidden="true" />{post.comments}</span>
        </span>
      </span>
    </button>
  );
}

export function PostPopup({ post, person, onClose }) {
  return (
    <Dialog label="Post" onClose={onClose} className={post.photos.length ? "max-w-4xl" : "max-w-lg"}>
      <div className={post.photos.length ? "grid md:grid-cols-[1.4fr_1fr]" : ""}>
        {post.photos.length > 0 && (
          <PhotoCarousel photos={post.photos} label={post.place} frame={1} className="h-[46vh] md:h-[70vh]" />
        )}
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-3 pr-12">
            <Avatar name={person.name} seed={person.id} size={44} />
            <span>
              <span className="block text-[15px] font-semibold">{person.name}</span>
              <span className="block text-[13px] text-text-muted">{dayMonth(post.date)}, {yearOf(post.date)}</span>
            </span>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed">{post.caption}</p>
          <p className="mt-4 flex gap-4 text-sm text-text-2">
            <span className="inline-flex items-center gap-1.5"><Heart size={18} aria-hidden="true" />{post.likes}</span>
            <span className="inline-flex items-center gap-1.5"><MessageCircle size={18} aria-hidden="true" />{post.comments}</span>
          </p>
          <p className="mt-6 border-t border-line pt-4 text-[13px] text-text-muted">In the real page this is the same popup the Feed uses, with comments, edit, archive and delete.</p>
        </div>
      </div>
    </Dialog>
  );
}

export function TripCard({ trip, now, own, shown, onToggleShown }) {
  const done = isDone(trip, now);
  return (
    <Card className="group/trip flex flex-col">
      <div className="relative aspect-[16/10] overflow-hidden bg-raised">
        <img src={trip.photo} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/trip:scale-[1.03]" />
        {!done && <span className="absolute left-3 top-3"><Chip variant="label" color="amber">In {plural(daysUntil(trip, now), "day", "days")}</Chip></span>}
      </div>
      <div className="p-4 pb-3 flex-1">
        <p className="font-display text-base font-semibold text-text">{trip.title}</p>
        <p className="mt-0.5 text-[13px] text-text-muted">{trip.place}, {trip.country}. {monthYear(trip.starts)}, {trip.days} days</p>
      </div>
      {own && (
        <button type="button" aria-pressed={shown} onClick={onToggleShown} className="flex min-h-[44px] items-center gap-2 border-t border-line-soft px-4 text-[13px] font-semibold text-text-2 hover:bg-raised hover:text-text transition">
          {shown ? <Eye size={16} aria-hidden="true" className="text-teal" /> : <EyeOff size={16} aria-hidden="true" />}
          {shown ? "On your profile" : "Only you can see this"}
        </button>
      )}
    </Card>
  );
}

export function NextTrip({ trip, now, className = "" }) {
  if (!trip) return null;
  return (
    <Card className={`flex items-stretch ${className}`}>
      <img src={trip.photo} alt="" className="w-28 sm:w-36 object-cover shrink-0" />
      <div className="min-w-0 flex-1 p-4">
        <p className={`text-[13px] font-semibold ${labelClasses("amber").text}`}>Next trip, in {plural(daysUntil(trip, now), "day", "days")}</p>
        <p className="mt-0.5 font-display text-lg font-semibold leading-snug">{trip.title}</p>
        <p className="mt-0.5 text-[13px] text-text-muted">{dayMonth(trip.starts)} to {dayMonth(trip.ends)}. Only you see this.</p>
      </div>
    </Card>
  );
}

// ---- Passport stamps ----

const SHAPES = {
  circle: (
    <>
      <circle cx="80" cy="80" r="74" strokeWidth="3" />
      <circle cx="80" cy="80" r="67" strokeWidth="1.5" />
    </>
  ),
  oval: (
    <>
      <ellipse cx="80" cy="80" rx="77" ry="56" strokeWidth="3" />
      <ellipse cx="80" cy="80" rx="70" ry="49" strokeWidth="1.5" strokeDasharray="3 3" />
    </>
  ),
  box: (
    <>
      <rect x="6" y="26" width="148" height="108" rx="10" strokeWidth="3" />
      <rect x="13" y="33" width="134" height="94" rx="5" strokeWidth="1.5" />
    </>
  ),
  gate: <path d="M8 142V62a72 48 0 0 1 144 0v80Z" strokeWidth="3" />,
  peak: (
    <>
      <path d="M46 8h68l40 72-40 72H46L6 80Z" strokeWidth="3" />
      <path d="M50 16h60l35 64-35 64H50L15 80Z" strokeWidth="1.5" />
    </>
  ),
};
const TILT = [-7, 5, -3, 8, -5, 4];

// One finished trip: its place, its country and when. Drawn, so it needs no image.
export function Stamp({ trip, index = 0, size = 140, faint = false }) {
  const size1 = Math.min(25, 190 / Math.max(trip.place.length, 5));
  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      role="img"
      aria-label={`${trip.place}, ${trip.country}, ${monthYear(trip.starts)}`}
      className={`max-w-full h-auto transition-transform duration-300 group-hover/stamp:rotate-0 ${labelClasses(trip.color).text} ${faint ? "opacity-60" : ""}`}
      style={{ transform: `rotate(${TILT[index % TILT.length]}deg)` }}
    >
      <g fill="none" stroke="currentColor" strokeDasharray={faint ? "6 5" : undefined}>{SHAPES[trip.shape]}</g>
      <g fill="currentColor" textAnchor="middle" className="font-display">
        <text x="80" y="60" fontSize="12" fontWeight="600">{trip.country}</text>
        <text x="80" y="89" fontSize={size1} fontWeight="700">{trip.place}</text>
        <text x="80" y="111" fontSize="13" fontWeight="600">{monthYear(trip.starts)}</text>
      </g>
    </svg>
  );
}

export function StampWall({ trips, now, own, size, className = "" }) {
  const done = trips.filter((t) => isDone(t, now));
  const next = own ? trips.filter((t) => !isDone(t, now)) : [];
  if (done.length + next.length === 0) {
    return (
      <div className={`flex flex-wrap items-center gap-5 ${className}`}>
        <svg viewBox="0 0 160 160" width="110" height="110" aria-hidden="true" className="shrink-0 text-text-muted">
          <circle cx="80" cy="80" r="72" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="7 6" />
        </svg>
        <div className="max-w-xs">
          <p className="font-display text-lg font-semibold">{own ? "Your first stamp goes here" : "No stamps yet"}</p>
          {own && <p className="mt-1 mb-3 text-sm text-text-2">Save a trip with dates. When it ends, you get a stamp for it.</p>}
          {own && <Button icon={Route}>Plan a trip</Button>}
        </div>
      </div>
    );
  }
  return (
    <ul aria-label="Trips taken" className={`flex flex-wrap gap-3 ${className}`}>
      {[...next, ...done].map((t, i) => (
        <li key={t.id}>
          <button type="button" title={isDone(t, now) ? `Open ${t.title}` : `${t.title}: stamped when you're back`} className="group/stamp block rounded-xl p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
            <Stamp trip={t} index={i} size={size} faint={!isDone(t, now)} />
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---- Dialogs ----

export function EditDialog({ person, onSave, onClose }) {
  const [draft, setDraft] = useState(person);
  const id = useId();
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggle = (i) =>
    set({ interests: draft.interests.includes(i) ? draft.interests.filter((x) => x !== i) : [...draft.interests, i] });
  return (
    <Dialog label="Edit profile" onClose={onClose} className="max-w-xl p-5 sm:p-6">
      <h2 className="pr-12 font-display text-xl font-semibold">Edit profile</h2>
      <div className="mt-5 flex items-center gap-4">
        <Avatar name={draft.name || "?"} seed={person.id} size="lg" />
        <Button variant="secondary" icon={Camera}>Change photo</Button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Name" id={`${id}n`}><Input id={`${id}n`} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Home" id={`${id}h`}><Input id={`${id}h`} icon={MapPin} iconClassName="text-coral" value={draft.home} onChange={(e) => set({ home: e.target.value })} placeholder="City, country" /></Field>
      </div>
      <Field label="Bio" id={`${id}b`} hint={`${160 - draft.bio.length} characters left`} className="mt-4">
        <textarea id={`${id}b`} rows={3} maxLength={160} value={draft.bio} onChange={(e) => set({ bio: e.target.value })} className="w-full resize-none rounded-field border border-line bg-bg px-4 py-2.5 text-[15px] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30" />
      </Field>
      <fieldset className="mt-4">
        <legend className="mb-2 text-[13px] font-semibold text-text-2">What you travel for</legend>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <Chip key={i.value} variant="filter" selectedLook="tint" color={i.color} selected={draft.interests.includes(i.value)} onClick={() => toggle(i.value)}>{i.value}</Chip>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button disabled={!draft.name.trim()} onClick={() => { onSave(draft); onClose(); }}>Save changes</Button>
      </div>
    </Dialog>
  );
}

export function PeopleDialog({ title, onClose }) {
  const [following, setFollowing] = useState(() => VOYAGERS.filter((v) => v.following).map((v) => v.id));
  return (
    <Dialog label={title} onClose={onClose} className="max-w-md p-5">
      <h2 className="pr-12 font-display text-xl font-semibold">{title}</h2>
      <ul className="mt-4 space-y-1">
        {VOYAGERS.map((v) => {
          const on = following.includes(v.id);
          return (
            <li key={v.id} className="flex items-center gap-3 py-1.5">
              <Avatar name={v.name} seed={v.id} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{v.name}</span>
                <span className="block truncate text-[13px] text-text-muted">{v.home}</span>
              </span>
              <Button variant={on ? "ghost" : "secondary"} aria-pressed={on} onClick={() => setFollowing((f) => (on ? f.filter((x) => x !== v.id) : [...f, v.id]))}>
                {on ? "Following" : "Follow"}
              </Button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

export function Empty({ title, body, action }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">{body}</p>
      {action && <Button icon={Plus} className="mt-4">{action}</Button>}
    </div>
  );
}
