import { useState } from "react";
import { Flag, MessageCircle, UsersRound } from "lucide-react";
import ReportDialog from "../safety/ReportDialog";
import { Button, Card } from "../ui";
import { GroupTile, KindChip } from "./groupParts";
import { peopleCount } from "./groupData";
import * as groups from "../../services/groupService";
import { errorText } from "../../services/serverStatus";

// What someone outside a group sees: from Find groups, an invite, or the
// invite link (code). onChange gets the API's answer, which holds the group as
// they now see it (the whole group once they're in).
export default function JoinCard({ group, code, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);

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

  const join = () => run(() => groups.joinGroup(group.id, code), "Couldn't join. Try again.");
  const takeBack = () => run(() => groups.cancelRequest(group.id), "Couldn't take the request back.");
  const answer = (accept) => run(() => groups.answerInvite(group.id, accept), "Couldn't answer the invite.");

  let actions;
  let note;
  if (group.myStatus === "invited") {
    actions = (
      <div className="flex gap-2">
        <Button size="lg" className="flex-1" disabled={busy} onClick={() => answer(true)}>Accept invite</Button>
        <Button size="lg" variant="secondary" disabled={busy} onClick={() => answer(false)}>No thanks</Button>
      </div>
    );
    note = "You were invited. If a member (not a leader) invited you, a leader says yes too.";
  } else if (group.myStatus === "requested") {
    actions = (
      <Button size="lg" variant="secondary" className="w-full" disabled={busy} onClick={takeBack}>Take back my request</Button>
    );
    note = "You've asked to join. The leader or a co-leader will answer, and your bell will tell you.";
  } else if (group.kind === "public") {
    actions = <Button size="lg" className="w-full" disabled={busy} onClick={join}>{busy ? "Joining…" : "Join group"}</Button>;
    note = "Public group: you're in straight away, and you can leave any time.";
  } else {
    actions = <Button size="lg" className="w-full" disabled={busy} onClick={join}>{busy ? "Asking…" : "Ask to join"}</Button>;
    note =
      group.kind === "private"
        ? "Private group: only people with the link or an invite see this. The leader or a co-leader lets you in."
        : "The leader or a co-leader says yes first. Your bell will tell you.";
  }

  return (
    <Card className="p-6 sm:p-8 text-center">
      <GroupTile group={group} size={88} className="mx-auto" />
      <h1 className="mt-4 font-display text-[26px] font-bold leading-tight">{group.name}</h1>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[13px] text-text-muted">
        <KindChip kind={group.kind} />
        <span>{peopleCount(group.memberCount)}</span>
        {group.leader && <span>· Led by {group.leader.name}</span>}
      </div>
      {group.about && <p className="mt-4 mx-auto max-w-[420px] text-[15px] leading-relaxed text-text-2">{group.about}</p>}
      <ul className="mt-6 mx-auto max-w-[360px] space-y-2.5 text-left text-sm text-text-2">
        <li className="flex items-center gap-2.5">
          <UsersRound size={18} aria-hidden="true" className="text-lime-soft light:text-lime-deep shrink-0" />
          The people in it, and its leader and co-leaders
        </li>
        <li className="flex items-center gap-2.5">
          <MessageCircle size={18} aria-hidden="true" className="text-sky-soft light:text-sky-deep shrink-0" />
          The group chat, its trips and the costs you share
        </li>
      </ul>
      <div className="mt-7 mx-auto max-w-[360px]">
        {actions}
        <p className="mt-3 text-[13px] text-text-muted leading-snug">{note}</p>
        {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        {group.kind !== "private" && (
          <button
            type="button"
            disabled={reported}
            onClick={() => setReporting(true)}
            className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-text-muted hover:bg-raised hover:text-text disabled:hover:bg-transparent"
          >
            <Flag size={14} aria-hidden="true" />
            {reported ? "Reported. Thanks for telling us." : "Report the group"}
          </button>
        )}
      </div>
      {reporting && (
        <ReportDialog target={{ kind: "group", id: group.id }} who={group.name} onSent={() => setReported(true)} onClose={() => setReporting(false)} />
      )}
    </Card>
  );
}
