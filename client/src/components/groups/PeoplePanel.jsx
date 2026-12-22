import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, LogOut, MoreHorizontal, Trash2, UserPlus } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Dialog } from "../ui";
import InviteDialog from "./InviteDialog";
import { ROLE_LABEL } from "./groupData";
import * as groups from "../../services/groupService";
import { errorText } from "../../services/serverStatus";

// The People part of a group: invite, the vote to delete, who's waiting,
// invites out, the members, and leaving.

const leads = (role) => role === "leader" || role === "coleader";

// Who leads if the leader leaves: the co-leader who joined first; with no
// co-leaders, the member who joined first (the server decides the same way)
function nextLeader(members) {
  const byJoin = (a, b) => new Date(a.joinedAt) - new Date(b.joinedAt);
  const co = members.filter((m) => m.role === "coleader").sort(byJoin);
  return co[0] || members.filter((m) => m.role === "member").sort(byJoin)[0] || null;
}

const daysLeft = (endsAt) => Math.max(1, Math.ceil((new Date(endsAt) - Date.now()) / 864e5));

export default function PeoplePanel({ group, me, onChange }) {
  const [inviting, setInviting] = useState(false);
  const [confirm, setConfirm] = useState(null); // "leave" | "vote" | { remove: member }
  const [menuFor, setMenuFor] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const role = group.myRole;
  const canLead = leads(role);
  const others = group.members.filter((m) => String(m.id) !== String(me));
  const heir = role === "leader" ? nextLeader(others) : null;

  const run = async (key, call, fallback) => {
    setBusy(key);
    setError("");
    try {
      onChange(await call());
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy("");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(groups.inviteUrl(group.inviteCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setInviting(true);
    }
  };

  const v = group.deleteVote;

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button icon={UserPlus} className="flex-1 sm:flex-none" onClick={() => setInviting(true)}>Invite</Button>
        <Button variant="secondary" icon={copied ? Check : Copy} className="flex-1 sm:flex-none" onClick={copyLink}>
          <span role="status">{copied ? "Link copied" : "Copy invite link"}</span>
        </Button>
      </div>

      {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}

      {v && (
        <section aria-labelledby="vote-h" className="rounded-card border border-violet/60 bg-violet/[0.12] p-4">
          <p className="text-xs font-bold tracking-[0.04em] text-violet-soft light:text-violet-deep">
            VOTE · ENDS IN {daysLeft(v.endsAt)} {daysLeft(v.endsAt) === 1 ? "DAY" : "DAYS"}
          </p>
          <h2 id="vote-h" className="mt-1.5 font-semibold">Delete {group.name}?</h2>
          <p className="mt-1 text-sm text-text-2">
            {String(v.by?.id) === String(me) ? "You" : v.by?.name || "The leader"} asked. It's deleted if more than half of the {group.members.length} people say yes.
          </p>
          <div className="mt-3 h-2 rounded-full bg-raised overflow-hidden" aria-hidden="true">
            <div className="h-full bg-violet" style={{ width: `${Math.min(100, (v.yes / v.needed) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-violet-soft light:text-violet-deep">
            {v.yes} yes · {v.no} no · needs {v.needed} yes
            {v.myVote ? ` · you said ${v.myVote}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="!bg-violet !text-violet-ink !h-10" disabled={busy === "vote" || v.myVote === "yes"} onClick={() => run("vote", () => groups.vote(group.id, true), "Couldn't vote.")}>
              Yes, delete
            </Button>
            <Button variant="secondary" className="!h-10" disabled={busy === "vote" || v.myVote === "no"} onClick={() => run("vote", () => groups.vote(group.id, false), "Couldn't vote.")}>
              No, keep it
            </Button>
            {role === "leader" && (
              <Button variant="ghost" className="!h-10" disabled={busy === "vote"} onClick={() => run("vote", () => groups.cancelDeleteVote(group.id), "Couldn't call it off.")}>
                Call it off
              </Button>
            )}
          </div>
        </section>
      )}

      {canLead && group.requests.length > 0 && (
        <section aria-labelledby="waiting-h">
          <h2 id="waiting-h" className="mb-2 text-sm font-bold text-text-2">Waiting for a yes · {group.requests.length}</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {group.requests.map((r) => (
              <li key={r.user.id} className="p-3 flex flex-wrap items-center gap-3">
                <Avatar name={r.user.name} src={r.user.profilePicture} seed={r.user.id} size={40} />
                <div className="min-w-0 flex-1 basis-[150px]">
                  <p className="text-sm truncate">
                    <Link to={`/profile/${r.user.id}`} className="font-semibold hover:underline">{r.user.name}</Link>{" "}
                    <span className="text-text-muted">@{r.user.username}</span>
                  </p>
                  <p className="text-[13px] text-text-muted">
                    {r.via === "link" ? "Opened the invite link" : r.via === "invite" ? `${r.invitedBy?.name || "A member"} invited them · they said yes` : "Asked to join"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="light" className="!h-9 !px-4" disabled={busy === r.user.id} onClick={() => run(r.user.id, () => groups.answerRequest(group.id, r.user.id, true), "Couldn't let them in.")}>
                    Let in
                  </Button>
                  <Button variant="secondary" className="!h-9 !px-4" disabled={busy === r.user.id} onClick={() => run(r.user.id, () => groups.answerRequest(group.id, r.user.id, false), "Couldn't decline.")}>
                    Decline
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {group.invites.length > 0 && (
        <section aria-labelledby="invited-h">
          <h2 id="invited-h" className="mb-2 text-sm font-bold text-text-2">Invited · waiting for them · {group.invites.length}</h2>
          <ul className="rounded-card border border-line divide-y divide-line">
            {group.invites.map((i) => (
              <li key={i.user.id} className="px-3 py-2 flex items-center gap-3">
                <Avatar name={i.user.name} src={i.user.profilePicture} seed={i.user.id} size={30} />
                <p className="min-w-0 flex-1 text-sm truncate">
                  {i.user.name} <span className="text-text-muted">· by {String(i.invitedBy?.id) === String(me) ? "you" : (i.invitedBy?.name || "").split(" ")[0]}</span>
                </p>
                <Button variant="ghost" className="!h-9 !px-3" disabled={busy === `inv-${i.user.id}`} onClick={() => run(`inv-${i.user.id}`, () => groups.cancelInvite(group.id, i.user.id), "Couldn't take it back.")}>
                  Take back
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="members-h">
        <h2 id="members-h" className="mb-1 text-sm font-bold text-text-2">In the group · {group.members.length}</h2>
        <ul>
          {group.members.map((m) => {
            const self = String(m.id) === String(me);
            const canAct = !self && (role === "leader" || (role === "coleader" && m.role === "member"));
            return (
              <li key={m.id} className="flex items-center gap-3 min-h-[60px] border-b border-line-soft last:border-0">
                <Link to={`/profile/${m.id}`} className="flex items-center gap-3 min-w-0 flex-1 rounded-xl">
                  <Avatar name={m.name} src={m.profilePicture} seed={m.id} size={40} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{self ? "You" : m.name}</span>
                    <span className="block truncate text-[13px] text-text-muted">@{m.username}</span>
                  </span>
                </Link>
                {m.role === "leader" && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent text-accent-on">Leader</span>}
                {m.role === "coleader" && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border border-amber text-amber-soft light:text-amber-deep">Co-leader</span>}
                {canAct ? (
                  <button
                    type="button"
                    onClick={() => setMenuFor(m)}
                    aria-label={`Options for ${m.name}`}
                    className="w-11 h-11 inline-flex items-center justify-center rounded-full text-text-muted hover:bg-raised hover:text-text"
                  >
                    <MoreHorizontal size={18} aria-hidden="true" />
                  </button>
                ) : (
                  <span className="w-11" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Leave or delete" className="rounded-card border border-line p-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={LogOut} className="flex-1" onClick={() => setConfirm("leave")}>Leave group</Button>
          {role === "leader" && !v && (
            <Button variant="secondary" icon={Trash2} className="flex-1 !border-coral/60 !text-coral-soft light:!text-coral-deep" onClick={() => setConfirm("vote")}>
              Vote to delete
            </Button>
          )}
        </div>
        <p className="mt-3 text-[13px] text-text-muted leading-snug">
          {role === "leader"
            ? heir
              ? `If you leave, ${heir.name} leads (${heir.role === "coleader" ? "the co-leader who joined first" : "the first to join after you"}); co-leaders stay co-leaders. `
              : "You're the only one here: leaving deletes the group. "
            : ""}
          The group is deleted only if more than half of its people vote yes, the leader included.
        </p>
      </section>

      {inviting && <InviteDialog group={group} canLead={canLead} onClose={() => setInviting(false)} onChange={onChange} />}

      {menuFor && (
        <MemberDialog
          member={menuFor}
          myRole={role}
          onClose={() => setMenuFor(null)}
          onRole={(r) => run(menuFor.id, () => groups.setRole(group.id, menuFor.id, r), "Couldn't change that.")}
          onRemove={() => setConfirm({ remove: menuFor })}
        />
      )}

      {confirm === "leave" && (
        <ConfirmDialog
          title={`Leave ${group.name}?`}
          body={
            role === "leader" && heir
              ? `${heir.name} will lead the group. You can come back only by an invite or the link${group.kind === "public" ? ", or by joining again" : ""}.`
              : role === "leader"
                ? "You're the only one here, so the group will be deleted."
                : "You can come back by an invite or the link."
          }
          confirmLabel="Leave"
          cancelLabel="Stay"
          onClose={() => setConfirm(null)}
          onConfirm={() => run("leave", () => groups.leaveGroup(group.id), "Couldn't leave. Try again.")}
        />
      )}
      {confirm === "vote" && (
        <ConfirmDialog
          title="Start a vote to delete the group?"
          body={`Everyone gets 7 days to vote. Your vote counts as yes. The group is deleted once more than half of the ${group.members.length} people say yes.`}
          confirmLabel="Start the vote"
          cancelLabel="Not now"
          onClose={() => setConfirm(null)}
          onConfirm={() => run("vote", () => groups.startDeleteVote(group.id), "Couldn't start the vote.")}
        />
      )}
      {confirm?.remove && (
        <ConfirmDialog
          title={`Remove ${confirm.remove.name}?`}
          body="They leave the group now. They can come back only if they're invited or use the link."
          confirmLabel="Remove"
          onClose={() => setConfirm(null)}
          onConfirm={() => run(confirm.remove.id, () => groups.removeMember(group.id, confirm.remove.id), "Couldn't remove them.")}
        />
      )}
    </div>
  );
}

function MemberDialog({ member, myRole, onClose, onRole, onRemove }) {
  const titleId = useId();
  const act = (fn) => () => {
    onClose();
    fn();
  };
  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-sm">
      <div className="p-6">
        <div className="flex items-center gap-3 pr-10">
          <Avatar name={member.name} src={member.profilePicture} seed={member.id} size={44} />
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-semibold truncate">{member.name}</h2>
            <p className="text-[13px] text-text-muted">@{member.username} · {ROLE_LABEL[member.role]}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-2">
          {myRole === "leader" && member.role === "member" && (
            <Button variant="secondary" onClick={act(() => onRole("coleader"))}>Make co-leader</Button>
          )}
          {myRole === "leader" && member.role === "coleader" && (
            <Button variant="secondary" onClick={act(() => onRole("member"))}>Make a member again</Button>
          )}
          <Button variant="secondary" className="!text-coral-soft light:!text-coral-deep" onClick={act(onRemove)}>Remove from group</Button>
        </div>
      </div>
    </Dialog>
  );
}
