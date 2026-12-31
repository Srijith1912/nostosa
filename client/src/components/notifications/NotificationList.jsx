import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import { answerInvite } from "../../services/groupService";
import { answerFollowRequest } from "../../services/userService";
import { errorText } from "../../services/serverStatus";
import { TONE, ago, describe } from "./lines";

// The bell's lines, in the bell and on the Notifications page. A group invite
// and a follow request carry their own buttons while they're still waiting.
// onChange(items) hands back the list after an answer; onError(text).
export default function NotificationList({ items, onChange, onError, onOpen }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");

  const mark = (n, answered) => onChange(items.map((x) => (x.id === n.id ? { ...x, pending: false, answered } : x)));

  const answer = async (n, accept) => {
    setBusy(n.id);
    try {
      const res = await answerInvite(n.group.id, accept);
      mark(n, accept ? res.outcome : "declined");
      if (res.outcome === "joined") navigate(`/groups/${n.group.id}`);
    } catch (err) {
      onError(errorText(err, "Couldn't answer the invite."));
    } finally {
      setBusy("");
    }
  };

  const answerFollow = async (n, accept) => {
    setBusy(n.id);
    try {
      await answerFollowRequest(n.actor.id, accept);
      mark(n, accept ? "accepted" : "declined");
    } catch (err) {
      if (err.response?.status === 404) mark(n, "gone");
      else onError(errorText(err, "Couldn't answer that. Try again."));
    } finally {
      setBusy("");
    }
  };

  const small = "!h-9 !px-4";

  return (
    <ul>
      {items.map((n) => {
        const d = describe(n);
        const Icon = d.icon;
        const buttons = n.type === "group_invite" || n.type === "follow_request";
        const body = (
          <>
            <span className="relative shrink-0">
              {n.actor ? (
                <Avatar name={n.actor.name} src={n.actor.profilePicture} seed={n.actor.id} size={40} />
              ) : (
                <span className={`w-10 h-10 rounded-full flex items-center justify-center ${TONE[d.tone]}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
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
        // A follow request leads to the person; an invite to nothing (its buttons answer it)
        const to = n.type === "follow_request" ? (n.actor ? `/profile/${n.actor.id}` : null) : n.type === "group_invite" ? null : d.to;
        return (
          <li key={n.id} className={`border-t border-line-soft ${n.read ? "" : "bg-raised/50"}`}>
            {to ? (
              <Link to={to} onClick={onOpen} className="flex gap-3 px-4 py-3 hover:bg-raised">
                {body}
              </Link>
            ) : (
              <div className="flex gap-3 px-4 py-3">{body}</div>
            )}
            {buttons && (n.type === "follow_request" ? n.actor : n.group) && (
              <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pl-[68px] -mt-1">
                {n.pending ? (
                  n.type === "follow_request" ? (
                    <>
                      <Button className={small} disabled={busy === n.id} onClick={() => answerFollow(n, true)} aria-label={`Accept ${n.actor.name}`}>
                        Accept
                      </Button>
                      <Button variant="secondary" className={small} disabled={busy === n.id} onClick={() => answerFollow(n, false)} aria-label={`Decline ${n.actor.name}`}>
                        Decline
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button className={small} disabled={busy === n.id} onClick={() => answer(n, true)}>
                        Accept
                      </Button>
                      <Button variant="secondary" className={small} disabled={busy === n.id} onClick={() => answer(n, false)}>
                        No thanks
                      </Button>
                    </>
                  )
                ) : n.type === "follow_request" ? (
                  <span className="text-[13px] text-text-muted">
                    {n.answered === "accepted" ? "Accepted · they follow you now" : n.answered === "declined" ? "Declined" : "Answered"}
                  </span>
                ) : (
                  <span className="text-[13px] text-text-muted">
                    {n.answered === "requested" ? "Accepted · a leader says yes next" : n.answered === "declined" ? "You said no" : "Answered"}
                    {n.answered !== "declined" && (
                      <>
                        {" · "}
                        <Link to={d.to} onClick={onOpen} className="font-semibold text-amber-soft light:text-amber-deep hover:underline">
                          Open
                        </Link>
                      </>
                    )}
                  </span>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
