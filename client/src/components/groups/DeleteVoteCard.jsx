import { useState } from "react";
import { ChevronDown, Vote } from "lucide-react";
import { Button, ConfirmDialog } from "../ui";
import * as groups from "../../services/groupService";
import { errorText } from "../../services/serverStatus";

// The vote to delete the group: on the People tab, and pinned at the top of
// the chat as a slim strip that opens to vote (open or folded is remembered
// for that vote on this device). It starts open only for the leader once the
// vote has passed, so they see the Delete button.
// More than half saying yes doesn't delete the group by itself: the leader
// presses Delete.

const daysLeft = (endsAt) => Math.max(1, Math.ceil((new Date(endsAt) - Date.now()) / 864e5));
// Folding is remembered per vote and per stage: once a vote passes it opens
// again, so the leader sees the Delete button.
const passedOf = (v) => Boolean(v && v.yes >= v.needed);
const foldKey = (group) =>
  `nostosa:vote-folded:${group.id}:${group.deleteVote?.startedAt || ""}${passedOf(group.deleteVote) ? ":passed" : ""}`;

export default function DeleteVoteCard({ group, me, onChange, pinned = false }) {
  const v = group.deleteVote;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [folded, setFolded] = useState(() => {
    if (!pinned) return false;
    const saved = localStorage.getItem(foldKey(group));
    if (saved) return saved === "1";
    return !(passedOf(group.deleteVote) && group.myRole === "leader");
  });
  if (!v) return null;

  const isLeader = group.myRole === "leader";
  const passed = passedOf(v);
  const asker = String(v.by?.id) === String(me) ? "You" : v.by?.name || "The leader";
  const leaderName = group.members.find((m) => m.role === "leader")?.name?.split(" ")[0] || "the leader";
  const fold = (on) => {
    setFolded(on);
    localStorage.setItem(foldKey(group), on ? "1" : "0");
  };

  const run = async (call, fallback) => {
    setBusy(true);
    setError("");
    try {
      onChange(await call());
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const status = passed
    ? "The vote passed"
    : `Vote · ends in ${daysLeft(v.endsAt)} ${daysLeft(v.endsAt) === 1 ? "day" : "days"}`;

  if (pinned && folded) {
    return (
      <button
        type="button"
        onClick={() => fold(false)}
        aria-expanded="false"
        className="flex min-h-[44px] w-full shrink-0 items-center gap-2 border-b border-violet/30 bg-violet/[0.1] px-4 text-left text-[13px] text-violet-soft light:text-violet-deep"
      >
        <Vote size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          <b>{passed ? "The vote passed:" : "Vote:"}</b> delete the group? {v.yes} yes of {v.needed}
        </span>
        <span className="shrink-0 font-bold">{passed && isLeader ? "Decide" : v.myVote ? "Open" : "Vote"}</span>
      </button>
    );
  }

  return (
    <section
      aria-label={`Vote to delete ${group.name}`}
      className={pinned ? "max-h-[45vh] shrink-0 overflow-y-auto border-b border-violet/40 bg-violet/[0.12] px-4 py-3" : "rounded-card border border-violet/60 bg-violet/[0.12] p-4"}
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-xs font-bold tracking-[0.04em] text-violet-soft light:text-violet-deep">{status.toUpperCase()}</p>
        {pinned && (
          <button
            type="button"
            onClick={() => fold(true)}
            aria-expanded="true"
            aria-label="Fold the vote away"
            className="-mr-2 -mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text"
          >
            <ChevronDown size={16} aria-hidden="true" className="rotate-180" />
          </button>
        )}
      </div>
      <h2 className="mt-1 font-semibold">Delete {group.name}?</h2>
      <p className="mt-1 text-sm text-text-2">
        {passed
          ? isLeader
            ? `More than half of the ${group.members.length} people said yes. It's up to you now: delete the group, or call the vote off.`
            : `More than half of the ${group.members.length} people said yes. ${leaderName} decides whether to delete it.`
          : `${asker} asked. When more than half of the ${group.members.length} people say yes, the leader can delete it.`}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className="h-full bg-violet" style={{ width: `${Math.min(100, (v.yes / v.needed) * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-[13px] text-violet-soft light:text-violet-deep">
        {v.yes} yes · {v.no} no · needs {v.needed} yes{v.myVote ? ` · you said ${v.myVote}` : ""}
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {passed && isLeader && (
          <Button className="!h-10 !bg-coral !text-coral-ink" disabled={busy} onClick={() => setAsking(true)}>
            Delete the group
          </Button>
        )}
        <Button className="!h-10 !bg-violet !text-violet-ink" disabled={busy || v.myVote === "yes"} onClick={() => run(() => groups.vote(group.id, true), "Couldn't vote.")}>
          Yes, delete
        </Button>
        <Button variant="secondary" className="!h-10" disabled={busy || v.myVote === "no"} onClick={() => run(() => groups.vote(group.id, false), "Couldn't vote.")}>
          No, keep it
        </Button>
        {isLeader && (
          <Button variant="ghost" className="!h-10" disabled={busy} onClick={() => run(() => groups.cancelDeleteVote(group.id), "Couldn't call it off.")}>
            Call it off
          </Button>
        )}
      </div>
      {asking && (
        <ConfirmDialog
          title={`Delete ${group.name}?`}
          body="The chat, the costs and the member list go for good. Linked trips go back to whoever made them."
          confirmLabel="Hold to delete"
          hold
          onConfirm={() => run(() => groups.confirmDelete(group.id), "Couldn't delete the group.")}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  );
}
