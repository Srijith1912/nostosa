import { Bell as BellIcon, Check, Crown, History, Link2, Link2Off, LogOut, Map as MapIcon, MessageCircle, Send, ShieldAlert, ShieldCheck, Trash2, UserPlus, Users, Vote, X } from "lucide-react";

// What each bell line says, its icon and colour, and where it leads (server:
// utils/groups.js notify). Used by the bell and the Notifications page.

const quoted = (n) => (n.data?.text ? <> "<b>{n.data.text}</b>"</> : "");

// The words and where a line leads, by type (server: utils/groups.js notify)
export function describe(n) {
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

export const TONE = {
  lime: "bg-lime/[0.16] text-lime-soft light:text-lime-deep",
  violet: "bg-violet/[0.16] text-violet-soft light:text-violet-deep",
  teal: "bg-teal/[0.16] text-teal-soft light:text-teal-deep",
  amber: "bg-amber/[0.16] text-amber-soft light:text-amber-deep",
  coral: "bg-coral/[0.16] text-coral-soft light:text-coral-deep",
  sky: "bg-sky/[0.16] text-sky-soft light:text-sky-deep",
};

export function ago(date) {
  const s = Math.max(0, (Date.now() - new Date(date)) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
