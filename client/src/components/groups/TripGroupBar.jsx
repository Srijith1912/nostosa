import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, History, UsersRound, Wallet } from "lucide-react";
import { Avatar, Button } from "../ui";
import { decideSuggestion, getSuggestions, getTripChanges, withdrawSuggestion } from "../../services/tripService";
import { errorText } from "../../services/serverStatus";

// The group strip on a group trip's page: which group, who may change it,
// what changed lately, and the suggested changes waiting for a leader.
// version is the trip's version: the lists load again whenever it moves.

const ago = (at) => {
  const mins = Math.round((Date.now() - new Date(at)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const first = (name = "") => name.split(" ")[0] || "Someone";

// Who you are to the trip, and how changes happen
function roleText(access) {
  const how = access.group.editMode === "leaders" ? "the leaders edit it" : "members suggest changes for a leader to accept";
  if (access.isOwner) return `${access.groupRole === "leader" ? "You made it and lead the group" : "You made it"} · ${how}`;
  if (access.role === "leader") return `${access.groupRole === "leader" ? "You lead the group" : "You're a co-leader"} · ${how}`;
  return access.canSuggest ? "You can suggest changes; a leader accepts them" : "Only the leaders change this trip";
}

export default function TripGroupBar({ tripId, version, access, onTrip }) {
  const [changes, setChanges] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    getTripChanges(tripId)
      .then((list) => live && setChanges(list))
      .catch(() => live && setChanges([]));
    getSuggestions(tripId)
      .then((list) => live && setSuggestions(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [tripId, version, tick]);

  const decide = async (s, accept) => {
    setBusy(s.id);
    setError("");
    try {
      const res = await decideSuggestion(tripId, s.id, accept);
      if (res.trip) onTrip(res.trip, accept ? `${first(s.by?.name)}'s changes are in.` : "");
      setTick((n) => n + 1);
    } catch (err) {
      setError(errorText(err, "Couldn't do that. Try again."));
    } finally {
      setBusy("");
    }
  };

  const withdraw = async (s) => {
    setBusy(s.id);
    try {
      await withdrawSuggestion(tripId, s.id);
      setTick((n) => n + 1);
    } catch (err) {
      setError(errorText(err, "Couldn't take it back. Try again."));
    } finally {
      setBusy("");
    }
  };

  const latest = changes?.[0];
  const g = access.group;

  return (
    <section aria-label={`In the group ${g.name}`} className="rounded-card border border-line-soft bg-surface">
      <div className="flex items-start gap-3 p-4">
        <span aria-hidden="true" className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-amber-soft light:text-amber-deep">
          <UsersRound size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            In <Link to={`/groups/${g.id}`} className="font-semibold text-amber-soft light:text-amber-deep hover:underline">{g.name}</Link>
          </p>
          <p className="text-[13px] text-text-muted">{roleText(access)}</p>
        </div>
        <Button as={Link} to={`/groups/${g.id}?tab=costs&trip=${tripId}`} variant="secondary" icon={Wallet} className="!h-10 !px-3 !text-[13px] shrink-0">
          Costs
        </Button>
      </div>

      {suggestions.length > 0 && (
        <div className="border-t border-line-soft px-4 py-3 space-y-3">
          <h3 className="text-xs font-bold tracking-[0.04em] text-text-2">
            {access.canDecide ? `WAITING FOR A YES · ${suggestions.length}` : "YOUR SUGGESTION IS WAITING"}
          </h3>
          {suggestions.map((s) => (
            <div key={s.id} className="rounded-xl bg-raised/60 p-3">
              <div className="flex items-center gap-2">
                <Avatar name={s.by?.name} src={s.by?.profilePicture} seed={s.by?.id} size={28} />
                <p className="min-w-0 flex-1 truncate text-sm">
                  <span className="font-semibold">{access.canDecide ? s.by?.name : "You"}</span>
                  <span className="text-text-muted"> · {ago(s.at)}</span>
                </p>
              </div>
              <ul className="mt-2 space-y-0.5 text-[13px] text-text-2 list-disc pl-5">
                {s.lines.map((l) => <li key={l}>{l}</li>)}
              </ul>
              {s.stale && (
                <p className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">
                  The trip changed after this was suggested{access.canDecide ? ", so it can only be declined." : ". Suggest it again on the new plan."}
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {access.canDecide ? (
                  <>
                    {!s.stale && (
                      <Button variant="light" className="!h-9 !px-4" disabled={busy === s.id} onClick={() => decide(s, true)}>Accept</Button>
                    )}
                    <Button variant="secondary" className="!h-9 !px-4" disabled={busy === s.id} onClick={() => decide(s, false)}>Decline</Button>
                  </>
                ) : (
                  <Button variant="secondary" className="!h-9 !px-4" disabled={busy === s.id} onClick={() => withdraw(s)}>Take it back</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert" className="px-4 pb-3 text-sm text-coral-soft light:text-coral-deep">{error}</p>}

      {changes && changes.length > 0 && (
        <div className="border-t border-line-soft">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="trip-changes"
            className="flex min-h-[48px] w-full items-center gap-2 px-4 text-left text-sm"
          >
            <History size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-semibold">What changed</span>
              <span className="text-text-muted"> · {first(latest.user?.name)}, {ago(latest.at)}</span>
            </span>
            <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ol id="trip-changes" className="px-4 pb-4 space-y-3">
              {changes.map((c) => (
                <li key={c.id} className="text-[13px]">
                  <p className="text-text-muted">
                    <span className="font-semibold text-text">{c.user?.name || "Someone"}</span>
                    {c.approvedBy ? ` · accepted by ${first(c.approvedBy.name)}` : ""} · {ago(c.at)}
                  </p>
                  <ul className="mt-0.5 list-disc pl-5 text-text-2">
                    {c.lines.map((l) => <li key={l}>{l}</li>)}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
