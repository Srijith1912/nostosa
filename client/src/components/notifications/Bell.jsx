import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell as BellIcon, Check, Crown, History, Link2, Link2Off, LogOut, Map as MapIcon, MessageCircle, Send, ShieldAlert, ShieldCheck, Trash2, UserPlus, Users, Vote, X } from "lucide-react";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import { listNotifications, markRead, unreadCount } from "../../services/notificationService";
import { answerInvite } from "../../services/groupService";
import { errorText, isOffline } from "../../services/serverStatus";

// The bell in the navbar: a count of what's new, and a list that opens under
// it. It checks every minute while the page is in view (the free server can't
// push), when you come back to the tab, and when a page fires "nostosa:bell".
// Opening the list marks it read.

const EVERY = 60_000;

const quoted = (n) => (n.data?.text ? <> "<b>{n.data.text}</b>"</> : "");

// The words and where a line leads, by type (server: utils/groups.js notify)
function describe(n) {
  const who = n.actor?.name || "Someone";
  const group = n.group?.name || n.groupName || "a group";
  const to = n.group ? `/groups/${n.group.id}` : null;
  const trip = n.data?.tripTitle || "a trip";
  const tripTo = n.data?.trip ? `/trips/${n.data.trip}` : to;
  const line = n.data?.line ? `${n.data.line}${n.data.more > 0 ? ` and ${n.data.more} more` : ""}` : "";
  switch (n.type) {
    case "group_invite":
      return { icon: UserPlus, tone: "lime", text: <><b>{who}</b> invited you to <b>{group}</b></>, to };
    case "join_request": {
      const how = n.data?.via === "link" ? "opened the invite link to" : n.data?.via === "invite" ? "said yes to an invite to" : "asked to join";
      return { icon: ShieldCheck, tone: "violet", text: <><b>{who}</b> {how} <b>{group}</b></>, to };
    }
    case "join_accepted":
      return { icon: Users, tone: "teal", text: <>You're in <b>{group}</b></>, to };
    case "made_coleader":
      return { icon: Crown, tone: "amber", text: <><b>{who}</b> made you a co-leader of <b>{group}</b></>, to };
    case "new_leader":
      return { icon: Crown, tone: "amber", text: <>You lead <b>{group}</b> now{n.actor ? <> ({who} left)</> : null}</>, to };
    case "delete_vote_passed":
      return { icon: Vote, tone: "coral", text: <>The vote to delete <b>{group}</b> passed. It's yours to delete or call off.</>, to: n.group ? `/groups/${n.group.id}?tab=people` : null };
    case "delete_vote":
      return { icon: Vote, tone: "violet", text: <><b>{who}</b> started a vote to delete <b>{group}</b></>, to };
    case "group_deleted":
      return { icon: Trash2, tone: "coral", text: <><b>{n.groupName || "A group"}</b> was deleted</>, to: null };
    case "removed":
      return { icon: LogOut, tone: "coral", text: <><b>{who}</b> removed you from <b>{group}</b></>, to: null };
    case "chat": {
      const count = n.data?.count || 1;
      return {
        icon: MessageCircle,
        tone: "lime",
        text: n.data?.direct ? (
          <><b>{who}</b>: {n.data?.last || "a message"}{count > 1 ? <> · {count} new messages</> : null}</>
        ) : (
          <><b>{who}</b> in <b>{group}</b>: {n.data?.last || "a message"}{count > 1 ? <> · {count} new messages</> : null}</>
        ),
        to,
      };
    }
    // Linked trips (step 2)
    case "link_request":
      return { icon: Link2, tone: "violet", text: <><b>{who}</b> wants to add <b>{trip}</b> to <b>{group}</b></>, to };
    case "link_accepted":
      return { icon: Check, tone: "teal", text: <><b>{trip}</b> is in <b>{group}</b> now</>, to: tripTo };
    case "link_declined":
      return { icon: X, tone: "coral", text: <><b>{who}</b> didn't add <b>{trip}</b> to <b>{group}</b></>, to };
    case "trip_linked":
      return { icon: MapIcon, tone: "sky", text: <><b>{who}</b> added <b>{trip}</b> to <b>{group}</b></>, to: tripTo };
    case "trip_unlinked":
      return { icon: Link2Off, tone: "amber", text: <><b>{who}</b> took <b>{trip}</b> out of <b>{group}</b>. It's yours alone again.</>, to: tripTo };
    case "trip_changed":
      return { icon: History, tone: "sky", text: <><b>{who}</b> changed <b>{trip}</b>: {line}</>, to: tripTo };
    case "trip_suggestion":
      return { icon: Send, tone: "violet", text: <><b>{who}</b> suggested changes to <b>{trip}</b>: {line}</>, to: tripTo };
    case "suggestion_accepted":
      return { icon: Check, tone: "teal", text: <><b>{who}</b> accepted your changes to <b>{trip}</b></>, to: tripTo };
    case "suggestion_declined":
      return { icon: X, tone: "coral", text: <><b>{who}</b> declined your changes to <b>{trip}</b></>, to: tripTo };
    case "trip_vote":
      return { icon: Vote, tone: "violet", text: <><b>{who}</b> started a vote to delete <b>{trip}</b> in <b>{group}</b></>, to };
    case "trip_deleted":
      return { icon: Trash2, tone: "coral", text: <><b>{who}</b> deleted their trip <b>{trip}</b> from <b>{group}</b></>, to };
    // Direct messages from someone you don't follow
    case "dm_request":
      return { icon: MessageCircle, tone: "sky", text: <><b>{who}</b> wants to message you: {n.data?.last || "a message"}</>, to: to || "/groups?tab=requests" };
    // Private profiles
    case "follow_request":
      return { icon: UserPlus, tone: "violet", text: <><b>{who}</b> asked to follow you</>, to: "/settings#requests" };
    case "follow_accepted":
      return { icon: Check, tone: "teal", text: <><b>{who}</b> said yes: you follow them now</>, to: n.actor ? `/profile/${n.actor.id}` : null };
    // Warnings after the admin removed something that was reported
    case "post_removed":
      return { icon: ShieldAlert, tone: "coral", text: <>Your post{quoted(n)} was removed after reports. Please keep to the community rules.</>, to: null };
    case "comment_removed":
      return { icon: ShieldAlert, tone: "coral", text: <>Your comment{quoted(n)} was removed after reports. Please keep to the community rules.</>, to: null };
    case "message_removed":
      return { icon: ShieldAlert, tone: "coral", text: <>Your message{quoted(n)} in <b>{group}</b> was removed after reports. Please keep to the community rules.</>, to };
    case "group_removed":
      return { icon: ShieldAlert, tone: "coral", text: <>Your group <b>{n.data?.name || "a group"}</b> was removed after reports. Please keep to the community rules.</>, to: null };
    default:
      return { icon: BellIcon, tone: "sky", text: <>Something new in <b>{group}</b></>, to };
  }
}

const TONE = {
  lime: "bg-lime/[0.16] text-lime-soft light:text-lime-deep",
  violet: "bg-violet/[0.16] text-violet-soft light:text-violet-deep",
  teal: "bg-teal/[0.16] text-teal-soft light:text-teal-deep",
  amber: "bg-amber/[0.16] text-amber-soft light:text-amber-deep",
  coral: "bg-coral/[0.16] text-coral-soft light:text-coral-deep",
  sky: "bg-sky/[0.16] text-sky-soft light:text-sky-deep",
};

function ago(date) {
  const s = Math.max(0, (Date.now() - new Date(date)) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export default function Bell({ className = "" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  // Something new came in: the bell rings and the number pops (key changes).
  // Not for the first count after a page opens (the bell is made again on
  // every page), only when a later check finds more.
  const [bump, setBump] = useState(0);
  const lastCount = useRef(null);
  const [openOn, setOpenOn] = useState(null); // the page it was opened on
  const open = openOn === location.pathname;
  const [list, setList] = useState({ loading: false, items: [], error: "" });
  const [busy, setBusy] = useState("");
  const box = useRef(null);
  const panelId = useId();

  const check = useCallback(() => {
    if (document.visibilityState === "hidden" || isOffline()) return;
    unreadCount()
      .then((n) => {
        if (lastCount.current !== null && n > lastCount.current) setBump((b) => b + 1);
        lastCount.current = n;
        setCount(n);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const t = setInterval(check, EVERY);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("online", check);
    // A page that has just put lines to rest (the chat, say) asks for a fresh count
    window.addEventListener("nostosa:bell", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("online", check);
      window.removeEventListener("nostosa:bell", check);
    };
  }, [check]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpenOn(null);
    const onKey = (e) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const load = async () => {
    setList((l) => ({ ...l, loading: true, error: "" }));
    try {
      const d = await listNotifications();
      setList({ loading: false, items: d.items, error: "" });
      const rest = (n) => {
        lastCount.current = n;
        setCount(n);
      };
      if (d.unread) markRead().then(rest).catch(() => {});
      else rest(0);
    } catch (err) {
      setList((l) => ({ ...l, loading: false, error: errorText(err, "Couldn't load your notifications.") }));
    }
  };

  const toggle = () => {
    if (open) {
      setOpenOn(null);
      return;
    }
    setOpenOn(location.pathname);
    load();
  };

  const answer = async (n, accept) => {
    setBusy(n.id);
    try {
      const res = await answerInvite(n.group.id, accept);
      setList((l) => ({ ...l, items: l.items.map((x) => (x.id === n.id ? { ...x, pending: false, answered: accept ? res.outcome : "declined" } : x)) }));
      if (res.outcome === "joined") navigate(`/groups/${n.group.id}`);
    } catch (err) {
      setList((l) => ({ ...l, error: errorText(err, "Couldn't answer the invite.") }));
    } finally {
      setBusy("");
    }
  };

  const label = count ? `Notifications, ${count} new` : "Notifications";

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        title="Notifications"
        aria-expanded={open}
        aria-controls={panelId}
        className={`relative w-11 h-11 inline-flex items-center justify-center rounded-full border transition ${className}`}
      >
        <BellIcon key={`ring${bump}`} size={18} aria-hidden="true" className={bump ? "bell-ring" : ""} />
        {count > 0 && (
          <span key={`pop${bump}`} aria-hidden="true" className="badge-pop absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-coral-ink text-[10px] font-bold flex items-center justify-center">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="menu-grow origin-top-right fixed inset-x-4 top-[76px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem] max-h-[calc(100dvh-96px)] overflow-y-auto bg-surface border border-line rounded-card shadow-float text-left"
        >
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="font-display text-lg font-semibold text-text">Notifications</h2>
            <Link to="/groups" className="text-[13px] font-semibold text-amber-soft light:text-amber-deep hover:underline">Your groups</Link>
          </div>
          {list.error && <p role="alert" className="px-4 pb-2 text-sm text-coral-soft light:text-coral-deep">{list.error}</p>}
          {list.loading && !list.items.length ? (
            <p role="status" className="px-4 pb-4 text-sm text-text-2">Loading…</p>
          ) : !list.items.length ? (
            <p className="px-4 pb-5 text-sm text-text-2">Nothing yet. Invites, requests and news from your groups show up here.</p>
          ) : (
            <ul className="pb-1">
              {list.items.map((n) => {
                const d = describe(n);
                const Icon = d.icon;
                const body = (
                  <>
                    <span className="relative shrink-0">
                      {n.actor ? (
                        <Avatar name={n.actor.name} src={n.actor.profilePicture} seed={n.actor.id} size={40} />
                      ) : (
                        <span className={`w-10 h-10 rounded-full flex items-center justify-center ${TONE[d.tone]}`}><Icon size={18} aria-hidden="true" /></span>
                      )}
                      {n.actor && (
                        <span aria-hidden="true" className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-surface ${TONE[d.tone]} bg-surface`}>
                          <Icon size={11} strokeWidth={2.5} />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-snug text-text-2 [&_b]:text-text [&_b]:font-semibold">{d.text}</span>
                      <span className="block mt-0.5 text-xs text-text-muted">{ago(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-accent shrink-0" aria-label="New" />}
                  </>
                );
                return (
                  <li key={n.id} className={`border-t border-line-soft ${n.read ? "" : "bg-raised/50"}`}>
                    {d.to && n.type !== "group_invite" ? (
                      <Link to={d.to} className="flex gap-3 px-4 py-3 hover:bg-raised">{body}</Link>
                    ) : (
                      <div className="flex gap-3 px-4 py-3">{body}</div>
                    )}
                    {n.type === "group_invite" && n.group && (
                      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pl-[68px] -mt-1">
                        {n.pending ? (
                          <>
                            <Button className="!h-9 !px-4" disabled={busy === n.id} onClick={() => answer(n, true)}>Accept</Button>
                            <Button variant="secondary" className="!h-9 !px-4" disabled={busy === n.id} onClick={() => answer(n, false)}>No thanks</Button>
                          </>
                        ) : (
                          <span className="text-[13px] text-text-muted">
                            {n.answered === "requested" ? "Accepted · a leader says yes next" : n.answered === "declined" ? "You said no" : "Answered"}
                            {n.answered !== "declined" && (
                              <> · <Link to={d.to} className="font-semibold text-amber-soft light:text-amber-deep hover:underline">Open</Link></>
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
