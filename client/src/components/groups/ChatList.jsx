import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, ChevronRight, Clock, Crown, Inbox, Plus, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { Avatar, Button } from "../ui";
import { GroupTile } from "./groupParts";
import { KINDS, peopleCount } from "./groupData";
import { findGroups, myGroups } from "../../services/groupService";
import { errorText, isOffline } from "../../services/serverStatus";

// The Chats tab: your groups and the people you message (direct chats, kind
// "direct"), in one list, with All / Groups / People to narrow it. Each row has the last message, when
// it was sent and how many you haven't read; groups with new messages come
// first. Above it: Find groups to join, a new group (in the title row on
// phones), one line for invites waiting for you and people waiting for your
// yes, and on phones a row of groups you could join. activeId: the open chat
// (laptops show the list beside it). It checks again every 20 s while the page
// is in view, and when a chat is read or a message sent ("nostosa:groups").

const EVERY = 20000;
// The last answer, so moving between screens doesn't flash "Loading". Kept
// for the login it was loaded with, so it never shows to another account.
let cached = null; // { token, state }
const fromCache = () => (cached && cached.token === localStorage.getItem("token") ? cached.state : null);

const timeOf = (at) => {
  const d = new Date(at);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (now - d < 6 * 864e5) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};
// Phones: a few public and approval groups you're not in, sideways. Loaded
// once a visit (laptops have the Feed's side card instead).
let suggested = null;
function GroupsToTry() {
  const [list, setList] = useState(suggested);
  useEffect(() => {
    if (suggested || window.matchMedia("(min-width: 1024px)").matches || isOffline()) return undefined;
    let live = true;
    findGroups()
      .then((all) => {
        suggested = all.filter((g) => !g.myStatus).slice(0, 8);
        if (live) setList(suggested);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!list?.length) return null;
  return (
    <section aria-labelledby="groups-to-join" className="mt-3 lg:hidden">
      <div className="flex items-baseline justify-between gap-2 px-4">
        <h2 id="groups-to-join" className="text-[12px] font-bold uppercase tracking-[0.06em] text-text-muted">Groups to join</h2>
        <Link to="/groups?tab=find" className="text-[13px] font-semibold text-amber-soft hover:underline light:text-amber-deep">See all</Link>
      </div>
      <ul className="mt-2 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 scroll-px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {list.map((g) => (
          <li key={g.id} className="shrink-0 snap-start">
            <Link to={`/groups/${g.id}`} className="flex w-[148px] flex-col gap-2 rounded-card border border-line bg-surface p-3 transition hover:bg-raised">
              <GroupTile group={g} size={40} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-text">{g.name}</span>
                <span className="block truncate text-[12px] text-text-muted">{KINDS[g.kind]?.label} · {peopleCount(g.memberCount)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const whenOf = (g) => new Date(g.last?.at || g.lastActivityAt || 0).getTime();
const firstName = (p) => (p?.name || "").split(" ")[0] || "Someone";

function lastText(g) {
  if (!g.last) return "No messages yet";
  if (g.kind === "direct") return g.last.mine ? `You: ${g.last.text}` : g.last.text;
  const who = g.last.mine ? "You" : firstName(g.last.by);
  return `${who}: ${g.last.text}`;
}

// The picture beside a chat: the group's tile, or the person's picture
export function ChatTile({ g, size = 48 }) {
  if (g.kind !== "direct") return <GroupTile group={g} size={size} />;
  return <Avatar name={g.other?.name || g.name} src={g.photo} seed={g.other?.id} size={size === 48 ? "md" : size} />;
}

const SHOW = [
  { id: "all", label: "All" },
  { id: "groups", label: "Groups" },
  { id: "people", label: "People" },
];

// "2 invites and a join request"
function waitingLine(invites, requests) {
  const parts = [];
  if (invites) parts.push(invites === 1 ? "An invite for you" : `${invites} invites for you`);
  if (requests) parts.push(requests === 1 ? "a request to join" : `${requests} requests to join`);
  const line = parts.join(" and ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

function Row({ g, active }) {
  const unread = g.unread > 0;
  return (
    <li>
      <Link
        to={`/groups/${g.id}`}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-[72px] items-center gap-3 px-4 py-2.5 transition ${active ? "bg-raised" : "hover:bg-surface"}`}
      >
        <ChatTile g={g} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-baseline gap-2">
            <span className={`min-w-0 flex-1 truncate text-[15px] text-text ${unread ? "font-bold" : "font-semibold"}`}>
              {g.name}
              {g.myRole === "leader" && <Crown size={13} strokeWidth={2.25} className="ml-1 inline -mt-0.5 text-amber-soft light:text-amber-deep" role="img" aria-label="You lead it" />}
              {g.myRole === "coleader" && <ShieldCheck size={13} strokeWidth={2.25} className="ml-1 inline -mt-0.5 text-violet-soft light:text-violet-deep" role="img" aria-label="You're a co-leader" />}
              {g.request === "outgoing" && <Clock size={13} strokeWidth={2.25} className="ml-1 inline -mt-0.5 text-text-muted" role="img" aria-label="Waiting for them to accept" />}
            </span>
            {(g.last || g.lastActivityAt) && (
              <span className={`shrink-0 text-xs ${unread ? "font-bold text-accent light:text-amber-deep" : "text-text-muted"}`}>{timeOf(g.last?.at || g.lastActivityAt)}</span>
            )}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate text-sm ${unread ? "text-text-2" : "text-text-muted"} ${g.last ? "" : "italic"}`}>{lastText(g)}</span>
            {unread && (
              <UnreadCount n={g.unread} />
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

// A group's unread count: it pops when it goes up, and stops at 9+
function UnreadCount({ n }) {
  const [seen, setSeen] = useState(n);
  const [bump, setBump] = useState(0);
  if (n !== seen) {
    if (n > seen) setBump((b) => b + 1);
    setSeen(n);
  }
  return (
    <span key={bump} className={`grid h-5 min-w-[20px] shrink-0 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-on ${bump ? "badge-pop" : ""}`}>
      <span className="sr-only">Unread: {n}</span>
      <span aria-hidden="true">{n > 9 ? "9+" : n}</span>
    </span>
  );
}

export default function ChatList({ activeId }) {
  const [state, setState] = useState(() => fromCache() || { loading: true, groups: [], invites: [], requests: [], dmRequests: [], error: "" });
  const [show, setShow] = useState("all");
  const [openArchived, setOpenArchived] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.visibilityState === "hidden" || isOffline()) return;
      myGroups()
        .then((d) => {
          const next = { loading: false, groups: d.groups || [], invites: d.invites || [], requests: d.requests || [], dmRequests: d.dmRequests || [], error: "" };
          cached = { token: localStorage.getItem("token"), state: next };
          if (live) setState(next);
        })
        .catch((err) => live && setState((s) => ({ ...s, loading: false, error: s.groups.length ? "" : errorText(err, "Couldn't load your chats.") })));
    };
    load();
    const timer = setInterval(load, EVERY);
    window.addEventListener("nostosa:groups", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("nostosa:groups", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const all = [...state.groups].sort((a, b) => whenOf(b) - whenOf(a));
  const pick = (g) => show === "all" || (g.kind === "direct") === (show === "people");
  // Archived chats wait under their own line (a new message brings one back)
  const list = all.filter((g) => !g.archived && pick(g));
  const archived = all.filter((g) => g.archived && pick(g));
  const archivedUnread = archived.reduce((n, g) => n + (g.unread || 0), 0);
  const messageAsks = state.dmRequests.length;
  const asks = state.requests.reduce((n, r) => n + r.count, 0);
  const waiting = state.invites.length + asks;

  return (
    <div className="flex flex-col">
      <div className="flex gap-2 px-4 pb-2.5 pt-1 lg:pt-4">
        <Link
          to="/groups?tab=find"
          className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-raised px-3.5 text-sm text-text-muted transition hover:text-text-2"
        >
          <Search size={18} aria-hidden="true" className="shrink-0" />
          <span className="truncate">Find groups to join</span>
        </Link>
        <Link
          to="/groups/new"
          aria-label="New group"
          title="New group"
          className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-accent-on transition hover:brightness-105 lg:grid"
        >
          <Plus size={22} aria-hidden="true" />
        </Link>
      </div>

      {waiting > 0 && (
        <Link
          to="/groups?tab=invites"
          className="mx-4 mb-1.5 flex min-h-[48px] items-center gap-2.5 rounded-[14px] border border-violet/35 bg-violet/[0.12] px-3.5 text-sm font-semibold text-violet-soft light:text-violet-deep"
        >
          <UserPlus size={18} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">{waitingLine(state.invites.length, asks)}</span>
          <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
        </Link>
      )}

      {messageAsks > 0 && (
        <Link
          to="/groups?tab=requests"
          className="mx-4 mb-1.5 flex min-h-[48px] items-center gap-2.5 rounded-[14px] border border-sky/35 bg-sky/[0.12] px-3.5 text-sm font-semibold text-sky-soft light:text-sky-deep"
        >
          <Inbox size={18} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">{messageAsks === 1 ? "A message request" : `${messageAsks} message requests`}</span>
          <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
        </Link>
      )}

      <GroupsToTry />

      {state.error && <p role="alert" className="px-4 py-2 text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
      {state.loading ? (
        <p role="status" className="px-4 py-6 text-sm text-text-muted">Loading your chats…</p>
      ) : all.length ? (
        <>
          <div className="flex items-center gap-3 px-4 pb-1 pt-4">
            <h2 className="flex-1 text-[12px] font-bold uppercase tracking-[0.06em] text-text-muted">Your chats</h2>
            <div role="group" aria-label="Show" className="flex gap-1">
              {SHOW.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={show === s.id}
                  onClick={() => setShow(s.id)}
                  className={`relative h-8 rounded-full px-3 text-[13px] font-semibold transition after:absolute after:-inset-y-1.5 after:inset-x-0 ${
                    show === s.id ? "bg-text text-bg" : "text-text-2 hover:bg-raised hover:text-text"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {!list.length && (
            <p className="px-4 py-5 text-sm text-text-muted">
              {archived.length
                ? "Nothing else here: the rest is archived."
                : show === "people"
                  ? "No chats with people yet. Open someone's profile and press Message."
                  : "No group chats yet."}
            </p>
          )}
          <ul>
            {list.map((g) => (
              <Row key={g.id} g={g} active={String(g.id) === String(activeId)} />
            ))}
          </ul>
          {archived.length > 0 && (
            <>
              <button
                type="button"
                aria-expanded={openArchived}
                onClick={() => setOpenArchived((v) => !v)}
                className="flex min-h-[52px] w-full items-center gap-3 border-t border-line-soft px-4 text-left text-sm font-semibold text-text-2 hover:bg-raised hover:text-text"
              >
                <Archive size={18} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 flex-1">Archived · {archived.length}</span>
                {archivedUnread > 0 && <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-text">{archivedUnread} new</span>}
                <ChevronRight size={16} aria-hidden="true" className={`shrink-0 transition ${openArchived ? "rotate-90" : ""}`} />
              </button>
              {openArchived && (
                <ul aria-label="Archived chats">
                  {archived.map((g) => (
                    <Row key={g.id} g={g} active={String(g.id) === String(activeId)} />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      ) : (
        !state.error && (
          <div className="mx-4 mt-3 rounded-card border border-dashed border-line p-7 text-center">
            <Users size={28} aria-hidden="true" className="mx-auto text-text-muted" />
            <p className="mt-3 font-semibold">No chats yet</p>
            <p className="mt-1 text-sm text-text-2">Make a group for the people you travel with, find one to join, or message someone from their profile.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button as={Link} to="/groups/new" icon={Plus}>New group</Button>
              <Button as={Link} to="/groups?tab=find" variant="secondary" icon={Search}>Find groups</Button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
