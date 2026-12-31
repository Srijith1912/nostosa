import { Link } from "react-router-dom";
import { Lightbulb } from "lucide-react";
import { Avatar, Card, LABEL_COLORS, labelClasses } from "../ui";

// The blocks beside the feed.

export function MiniProfile({ user, tripCount }) {
  const stat = (n, one, many, to) => (
    <Link to={to} className="inline-flex items-baseline gap-1.5 min-h-[44px] pt-3 text-[13px] text-text-muted hover:text-text">
      <b className="text-base font-display text-text">{n}</b>
      {n === 1 ? one : many}
    </Link>
  );
  return (
    <Card as="section" aria-label="Your profile" className="px-5 pt-5 pb-2">
      <Link to={`/profile/${user?.id}`} className="group/me flex items-center gap-3">
        <Avatar name={user?.name} src={user?.profilePicture} seed={user?.id} size={48} />
        <span className="min-w-0">
          <span className="block truncate font-display text-base font-semibold text-text group-hover/me:underline underline-offset-4">{user?.name}</span>
          <span className="block truncate text-[13px] text-text-muted">{user?.homeCountry || "View your profile"}</span>
        </span>
      </Link>
      <div className="mt-4 border-t border-line-soft flex justify-between">
        {stat(tripCount ?? "–", "trip", "trips", "/trips")}
        {stat(user?.followerCount ?? 0, "Follower", "Followers", `/profile/${user?.id}`)}
      </div>
    </Card>
  );
}

const RANK_COLORS = LABEL_COLORS.filter((c) => c !== "blossom"); // blossom is for people

export function TrendingPlaces({ places }) {
  if (places.length === 0) return null;
  return (
    <Card as="section" className="p-5 pb-3">
      <h2 className="font-display text-lg font-semibold text-text">Trending this week</h2>
      <ol className="mt-2 -mx-2">
        {places.map((d, i) => {
          const place = d.country && d.country !== d.name ? `${d.name}, ${d.country}` : d.name;
          return (
            <li key={place}>
              <Link
                to={`/planner?destination=${encodeURIComponent(place)}`}
                title={`Plan a trip to ${d.name}`}
                className="min-h-[52px] flex items-center gap-3 rounded-xl px-2 hover:bg-raised transition"
              >
                <span
                  aria-hidden="true"
                  className={`w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center font-display font-bold ${labelClasses(RANK_COLORS[i % RANK_COLORS.length]).tint}`}
                >
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-text">{d.name}</span>
                  {d.country !== d.name && <span className="block truncate text-[13px] text-text-muted">{d.country}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export function TipCard({ tip }) {
  return (
    <section className="rounded-card border border-violet/30 bg-violet/[0.14] p-5">
      <h2 className="flex items-center gap-2 text-[13px] font-semibold text-amber-soft light:text-amber-deep">
        <Lightbulb size={16} aria-hidden="true" /> Travel tip of the day
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-text">{tip}</p>
    </section>
  );
}

// Why they're suggested: the server says (places you both went to, shared
// interests, the same pace); older answers only had the interests
const reason = (p) => {
  if (p.reason) return p.reason;
  const [a, b] = (p.sharedInterests || []).map((i) => i.toLowerCase());
  if (!a) return "Posted recently";
  return `Also into ${b ? `${a} and ${b}` : a}`;
};

// People to follow. `row` lays them out sideways, for between posts on phones.
export function SuggestedPeople({ people, followed, onToggle, row = false }) {
  if (people.length === 0) return null;
  return (
    <Card as="section" className="p-5">
      <h2 className="font-display text-lg font-semibold text-text">Travellers like you</h2>
      <ul
        className={
          row
            ? "mt-3 -mx-5 px-5 flex gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "mt-1 -mb-2"
        }
      >
        {people.map((p) => {
          const on = followed.has(p.id);
          const follow = (
            <button
              type="button"
              aria-pressed={on}
              aria-label={`Follow ${p.name}`}
              onClick={() => onToggle(p.id)}
              className={`shrink-0 h-11 px-4 rounded-full border text-sm font-semibold text-blossom-soft light:text-blossom-deep transition ${
                on ? "border-transparent bg-blossom/[0.16]" : "border-blossom hover:bg-blossom/[0.12]"
              }`}
            >
              {on ? "Following" : "Follow"}
            </button>
          );
          return row ? (
            <li key={p.id} className="w-[200px] shrink-0 rounded-card border border-line bg-bg p-4 flex flex-col items-center text-center">
              <Link to={`/profile/${p.id}`} className="max-w-full flex flex-col items-center">
                <Avatar name={p.name} src={p.profilePicture} seed={p.id} size={48} />
                <span className="mt-2 max-w-full truncate text-sm font-semibold text-text">{p.name}</span>
              </Link>
              <p className="mt-0.5 mb-3 min-h-[36px] text-[13px] leading-snug text-text-muted">{reason(p)}</p>
              {follow}
            </li>
          ) : (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <Link to={`/profile/${p.id}`} className="group/person min-w-0 flex-1 flex items-center gap-3">
                <Avatar name={p.name} src={p.profilePicture} seed={p.id} size={42} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-text group-hover/person:underline underline-offset-4">{p.name}</span>
                  <span className="block text-[13px] leading-snug text-text-muted">{reason(p)}</span>
                </span>
              </Link>
              {follow}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
