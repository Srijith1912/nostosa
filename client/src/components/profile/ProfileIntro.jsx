import { Link } from "react-router-dom";
import { ArrowRight, Ban, Check, Clock, Flag, Lock, MapPin, MessageCircle, Pencil, Settings, UserPlus } from "lucide-react";
import MoreMenu from "../safety/MoreMenu";
import SmartImage from "../SmartImage";
import { Avatar, Button, Chip, ScrollRow, labelClasses } from "../ui";
import { INTERESTS, formatTripDates } from "../../utils/tripOptions";
import Stamp from "./Stamp";
import { count, countryOf, daysUntil, listed, nextTrip, placeName } from "./profileData";

const interestColor = (name) => INTERESTS.find((i) => i.value === name)?.color;

// The person, beside their globe: photo, name, bio, numbers, next trip and
// Dream passport. onStat(id) opens a number's tab or list; onTrip(trip) finds a
// trip on the globe.
// someone else's: Follow, and a ⋯ with Report and Block (onSafety("report" | "block" | "unblock"))
export default function ProfileIntro({ profile, viewer, trips, posts, spots, onStat, onTrip, onEdit, onFollow, onMessage, onSafety }) {
  const own = profile.isSelf;
  const interests = profile.travelInterests;
  const shared = own ? [] : interests.filter((i) => viewer.travelInterests?.includes(i));
  const next = own ? nextTrip(trips) : null;
  const days = next ? daysUntil(next) : 0;
  const countries = new Set(trips.map((t) => countryOf(t.destination, spots)).filter(Boolean)).size;
  const since = new Date(profile.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const stats = [
    { id: "trips", n: trips.length, label: trips.length === 1 ? "trip" : "trips", color: "amber" },
    { id: "posts", n: posts.length, label: posts.length === 1 ? "post" : "posts", color: "sky" },
    { id: "followers", n: profile.followerCount, label: profile.followerCount === 1 ? "Voyager" : "Voyagers", color: "blossom" },
    { id: "following", n: profile.followingCount, label: "following", color: "teal" },
  ].filter((s) => own || s.id !== "trips" || s.n > 0); // others can't tell "none" from "none shown"

  return (
    <>
      <div className="flex items-center gap-4 sm:gap-5">
        <Avatar
          name={profile.name}
          src={profile.profilePicture}
          seed={profile.id}
          size={120}
          className="!h-[84px] !w-[84px] !text-3xl ring-4 ring-bg sm:!h-[108px] sm:!w-[108px] sm:!text-4xl"
        />
        <div className="min-w-0">
          <h1
            className={`line-clamp-2 break-words font-display font-bold leading-[1.1] tracking-[-0.02em] ${
              profile.name.length > 18 ? "text-[26px] sm:text-[32px]" : "text-[30px] sm:text-[42px]"
            }`}
          >
            {profile.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-text-2">
            {profile.username && <span className="font-semibold text-amber-soft light:text-amber-deep">@{profile.username}</span>}
            {profile.isPrivate && (
              <span className="inline-flex items-center gap-1.5">
                <Lock size={14} aria-hidden="true" className="shrink-0" />
                Private
              </span>
            )}
            {profile.homeCountry && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} aria-hidden="true" className="shrink-0 text-coral" />
                {profile.homeCountry}
              </span>
            )}
            <span>Voyager since {since}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 empty:hidden">
        {profile.bio && <p className="max-w-[52ch] whitespace-pre-line break-words leading-relaxed text-text-2">{profile.bio}</p>}
        {own && !profile.bio && (
          <button type="button" onClick={onEdit} className={`inline-flex min-h-[44px] items-center rounded-full border border-amber/40 px-4 text-left text-sm font-semibold transition hover:bg-amber/10 ${labelClasses("amber").text}`}>
            {interests.length ? "Add a short bio" : "Add a short bio and what you travel for"}
          </button>
        )}
        {interests.length > 0 && (
          <ul aria-label="Travel interests" className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <li key={i}>
                <Chip color={interestColor(i)} icon={shared.includes(i) ? Check : undefined}>{i}</Chip>
              </li>
            ))}
          </ul>
        )}
        {shared.length > 0 && <p className="text-sm text-text-2">You both travel for {listed(shared).toLowerCase()}.</p>}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="-mx-2.5 flex flex-1">
          {stats.map((s) => (
            <button key={s.id} type="button" onClick={() => onStat(s.id)} className="min-h-[44px] flex-1 rounded-2xl px-2.5 py-1 text-left transition hover:bg-raised/60">
              <span className={`block font-display text-[26px] font-semibold leading-none sm:text-[30px] ${labelClasses(s.color).text}`}>{s.n}</span>
              <span className="mt-1 block text-[13px] text-text-2">{s.label}</span>
            </button>
          ))}
        </div>
        {own ? (
          <div className="flex gap-2">
            <Button variant="secondary" icon={Pencil} onClick={onEdit}>Edit profile</Button>
            <Button as={Link} to="/settings" variant="secondary" iconOnly icon={Settings} aria-label="Settings" />
          </div>
        ) : (
          <div className="flex gap-2">
            {profile.blocked ? (
              <Button variant="secondary" icon={Ban} onClick={() => onSafety("unblock")}>Unblock</Button>
            ) : (
              <Button
                variant={profile.isFollowing || profile.requested ? "secondary" : "primary"}
                icon={profile.isFollowing ? Check : profile.requested ? Clock : UserPlus}
                onClick={onFollow}
                aria-pressed={profile.isFollowing || profile.requested}
              >
                {profile.isFollowing ? "Following" : profile.requested ? "Requested" : profile.isPrivate ? "Ask to follow" : "Follow"}
              </Button>
            )}
            {!profile.blocked && (
              <Button variant="secondary" icon={MessageCircle} onClick={onMessage}>
                Message
              </Button>
            )}
            <MoreMenu
              label={`More for ${profile.name}`}
              items={[
                { label: "Report account", icon: Flag, danger: true, onClick: () => onSafety("report") },
                ...(profile.blocked ? [] : [{ label: `Block ${profile.username ? `@${profile.username}` : profile.name}`, icon: Ban, danger: true, onClick: () => onSafety("block") }]),
              ]}
            />
          </div>
        )}
      </div>

      {next && (
        <button type="button" aria-label={`Next trip: ${next.title}. Show it on the globe`} onClick={() => onTrip(next)} className="group/next mt-5 flex max-w-full items-center gap-4 text-left">
          <span className="relative h-[72px] w-28 shrink-0 overflow-hidden rounded-2xl bg-raised">
            <SmartImage query={next.destination} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover/next:scale-[1.06]" />
          </span>
          <span className="min-w-0">
            <span className={`block text-[13px] font-semibold ${labelClasses("amber").text}`}>{days > 0 ? `Next trip, in ${count(days, "day")}` : "Happening now"}</span>
            <span className="block truncate font-display text-lg font-semibold leading-snug">{next.title}</span>
            <span className="flex items-center gap-1.5 text-[13px] text-text-2">
              {formatTripDates(next.startDate, next.duration)}
              <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover/next:translate-x-1" />
            </span>
          </span>
        </button>
      )}

      {trips.length > 0 && (
        <div className="mt-4">
          <p className="text-[13px] text-text-2">
            <span className="font-semibold text-text">Dream passport</span>
            {countries > 0 && <span className="ml-2">{count(countries, "country", "countries")}</span>}
          </p>
          <ScrollRow label="Dream passport" fade="from-transparent" innerClassName="!gap-0.5 -ml-1 py-1">
            {trips.map((t, i) => (
              <button
                key={t._id}
                type="button"
                title={t.title}
                aria-label={`Show ${placeName(t.destination)} on the globe`}
                onClick={() => onTrip(t)}
                className="group/stamp block shrink-0 rounded-2xl p-0.5 transition-transform duration-300 hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Stamp trip={t} country={countryOf(t.destination, spots)} index={trips.length - 1 - i} />
              </button>
            ))}
          </ScrollRow>
        </div>
      )}

      {own && trips.length === 0 && (
        <div className="mt-5">
          <p className="max-w-[46ch] text-text-2">
            Your Dream passport is empty. Spin the globe to find somewhere good, or plan a trip: every one you save gets a stamp.
          </p>
          <Button as={Link} to="/planner" className="mt-3">Plan a trip</Button>
        </div>
      )}
    </>
  );
}
