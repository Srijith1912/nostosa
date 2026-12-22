import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Link2, Link2Off, Plus, Trash2 } from "lucide-react";
import SmartImage from "../SmartImage";
import { Avatar, Button, ConfirmDialog, Dialog } from "../ui";
import * as groups from "../../services/groupService";
import { getTripSummaries } from "../../services/tripService";
import { errorText } from "../../services/serverStatus";
import { formatTripDates } from "../../utils/tripOptions";

// The Trips part of a group: its linked trips, trips waiting for a leader,
// votes to delete a trip, and adding one you made.

const leads = (role) => role === "leader" || role === "coleader";
const daysLeft = (endsAt) => Math.max(1, Math.ceil((new Date(endsAt) - Date.now()) / 864e5));
const datesOf = (t) => formatTripDates(t.startDate, t.duration) || "No dates yet";
const first = (name = "") => name.split(" ")[0] || "Someone";

// Pick one of your own trips that isn't in a group yet
function AddTripDialog({ group, onClose, onDone }) {
  const titleId = useId();
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let live = true;
    getTripSummaries()
      .then((list) => live && setTrips(list.filter((t) => !t.group)))
      .catch((err) => live && setError(errorText(err, "Couldn't load your trips.")));
    return () => {
      live = false;
    };
  }, []);
  const pick = async (t) => {
    setBusy(t._id);
    setError("");
    try {
      const res = await groups.linkTrip(group.id, t._id);
      onDone(res, res.outcome === "requested" ? `Sent to the leaders: "${t.title}"` : `"${t.title}" is in the group.`);
      onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't add that trip."));
      setBusy("");
    }
  };
  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <div className="p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Add a trip you made</h2>
        <p className="mt-1 text-sm text-text-2">
          {leads(group.myRole) ? "It goes straight into the group." : "A leader says yes first."} Your notes stay yours; everyone in the group sees the plan.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        <div className="mt-4">
          {trips === null && !error && <p role="status" className="text-sm text-text-muted">Loading your trips…</p>}
          {trips && trips.length === 0 && (
            <div className="rounded-card border border-dashed border-line p-5 text-center">
              <p className="text-sm text-text-2">All your trips are in groups already, or you haven't saved one.</p>
              <Button as={Link} to="/planner" variant="secondary" icon={Plus} className="mt-3">Plan a trip</Button>
            </div>
          )}
          {trips && trips.length > 0 && (
            <ul className="max-h-[50vh] overflow-y-auto divide-y divide-line rounded-card border border-line">
              {trips.map((t) => (
                <li key={t._id}>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => pick(t)}
                    className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-raised disabled:opacity-60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{t.title}</span>
                      <span className="block truncate text-[13px] text-text-muted">{t.destination} · {datesOf(t)}</span>
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-amber-soft light:text-amber-deep">
                      {busy === t._id ? "Adding…" : "Add"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function TripTile({ trip, canLead, onUnlink, onVote, voting }) {
  return (
    <li className="rounded-card border border-line bg-surface overflow-hidden">
      <Link to={`/trips/${trip.id}`} className="flex items-center gap-3 p-3 hover:bg-raised/40">
        <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-raised">
          <SmartImage query={trip.imageQuery || trip.destination} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-[15px]">{trip.title}</span>
          <span className="block truncate text-[13px] text-text-2">{datesOf(trip)} · {trip.duration} {trip.duration === 1 ? "day" : "days"}</span>
          {trip.madeBy && <span className="block truncate text-[13px] text-text-muted">Made by {trip.madeBy.name}</span>}
        </span>
      </Link>
      {canLead && (
        <div className="flex flex-wrap gap-x-1 border-t border-line-soft px-1.5 py-1">
          <Button variant="ghost" icon={Link2Off} className="!h-10 !text-[13px]" onClick={() => onUnlink(trip)}>Unlink</Button>
          {onVote && !voting && (
            <Button variant="ghost" icon={Trash2} className="!h-10 !text-[13px] hover:!text-coral-soft light:hover:!text-coral-deep" onClick={() => onVote(trip)}>
              Vote to delete
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export default function TripsPanel({ group, me, onChange }) {
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(null); // { unlink: trip } | { vote: trip }
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const role = group.myRole;
  const canLead = leads(role);
  const trips = group.trips || [];
  const waiting = group.linkRequests || [];
  const votes = group.tripVotes || [];

  const run = async (key, call, fallback, done = "") => {
    setBusy(key);
    setError("");
    setNote("");
    try {
      const res = await call();
      onChange(res);
      setNote(res?.tripDeleted ? "The vote passed. The trip is deleted." : done);
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={Link2} onClick={() => setAdding(true)} className="flex-1 sm:flex-none">Add a trip you made</Button>
        <p className="text-[13px] text-text-muted basis-full sm:basis-auto">
          {group.editMode === "leaders" ? "Leaders edit the trips." : "Anyone can suggest changes; a leader accepts them."}
        </p>
      </div>

      <p role="status" className="text-sm font-semibold text-teal-soft light:text-teal-deep empty:hidden">{note}</p>
      {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}

      {votes.map((v) => (
        <section key={v.trip.id} aria-label={`Vote on ${v.trip.title}`} className="rounded-card border border-violet/60 bg-violet/[0.12] p-4">
          <p className="text-xs font-bold tracking-[0.04em] text-violet-soft light:text-violet-deep">
            VOTE · ENDS IN {daysLeft(v.endsAt)} {daysLeft(v.endsAt) === 1 ? "DAY" : "DAYS"}
          </p>
          <h2 className="mt-1.5 font-semibold">Delete {v.trip.title}?</h2>
          <p className="mt-1 text-sm text-text-2">
            {String(v.by?.id) === String(me) ? "You" : first(v.by?.name)} asked. It's deleted for good if more than half of the {group.members.length} people say yes.
          </p>
          <div className="mt-3 h-2 rounded-full bg-raised overflow-hidden" aria-hidden="true">
            <div className="h-full bg-violet" style={{ width: `${Math.min(100, (v.yes / v.needed) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-violet-soft light:text-violet-deep">
            {v.yes} yes · {v.no} no · needs {v.needed} yes{v.myVote ? ` · you said ${v.myVote}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="!bg-violet !text-violet-ink !h-10" disabled={busy === v.trip.id || v.myVote === "yes"} onClick={() => run(v.trip.id, () => groups.tripVote(group.id, v.trip.id, true), "Couldn't vote.")}>
              Yes, delete
            </Button>
            <Button variant="secondary" className="!h-10" disabled={busy === v.trip.id || v.myVote === "no"} onClick={() => run(v.trip.id, () => groups.tripVote(group.id, v.trip.id, false), "Couldn't vote.")}>
              No, keep it
            </Button>
            {role === "leader" && (
              <Button variant="ghost" className="!h-10" disabled={busy === v.trip.id} onClick={() => run(v.trip.id, () => groups.cancelTripVote(group.id, v.trip.id), "Couldn't call it off.")}>
                Call it off
              </Button>
            )}
          </div>
        </section>
      ))}

      {waiting.length > 0 && (
        <section aria-labelledby="links-h">
          <h2 id="links-h" className="mb-2 text-sm font-bold text-text-2">
            {canLead ? `Trips waiting for a yes · ${waiting.length}` : "Waiting for a leader"}
          </h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {waiting.map((r) => (
              <li key={r.trip.id} className="p-3 flex flex-wrap items-center gap-3">
                <Avatar name={r.by.name} src={r.by.profilePicture} seed={r.by.id} size={40} />
                <div className="min-w-0 flex-1 basis-[150px]">
                  <p className="text-sm font-semibold truncate">{r.trip.title}</p>
                  <p className="text-[13px] text-text-muted truncate">
                    {canLead ? `${r.by.name} wants to add it` : "You asked to add it"} · {datesOf(r.trip)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {canLead ? (
                    <>
                      <Button variant="light" className="!h-9 !px-4" disabled={busy === r.trip.id} onClick={() => run(r.trip.id, () => groups.decideLink(group.id, r.trip.id, true), "Couldn't add it.", `"${r.trip.title}" is in the group.`)}>
                        Add
                      </Button>
                      <Button variant="secondary" className="!h-9 !px-4" disabled={busy === r.trip.id} onClick={() => run(r.trip.id, () => groups.decideLink(group.id, r.trip.id, false), "Couldn't decline.")}>
                        Decline
                      </Button>
                    </>
                  ) : (
                    <Button variant="secondary" className="!h-9 !px-4" disabled={busy === r.trip.id} onClick={() => run(r.trip.id, () => groups.cancelLinkRequest(group.id, r.trip.id), "Couldn't take it back.")}>
                      Take it back
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {trips.length > 0 ? (
        <section aria-labelledby="trips-h">
          <h2 id="trips-h" className="mb-2 text-sm font-bold text-text-2">Trips · {trips.length}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {trips.map((t) => (
              <TripTile
                key={t.id}
                trip={t}
                canLead={canLead}
                voting={votes.some((v) => String(v.trip.id) === String(t.id))}
                onUnlink={(trip) => setConfirm({ unlink: trip })}
                onVote={role === "leader" ? (trip) => setConfirm({ vote: trip }) : null}
              />
            ))}
          </ul>
        </section>
      ) : (
        <div className="rounded-card border border-dashed border-line px-6 py-10 text-center">
          <p className="font-semibold">No trips yet</p>
          <p className="mt-1 text-sm text-text-2">Add a trip you made, or plan one and add it here.</p>
          <Button as={Link} to="/planner" variant="secondary" icon={Plus} className="mt-4">Plan a trip</Button>
        </div>
      )}

      {adding && <AddTripDialog group={group} onClose={() => setAdding(false)} onDone={(res, msg) => { onChange(res); setNote(msg); }} />}
      {confirm?.unlink && (
        <ConfirmDialog
          title={`Unlink ${confirm.unlink.title}?`}
          body={`It goes back to ${confirm.unlink.madeBy?.name || "the person who made it"}, who keeps it. The group can't see it any more.`}
          confirmLabel="Unlink"
          onConfirm={() => run(confirm.unlink.id, () => groups.unlinkTrip(group.id, confirm.unlink.id), "Couldn't unlink it.", "Unlinked.")}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm?.vote && (
        <ConfirmDialog
          title={`Start a vote to delete ${confirm.vote.title}?`}
          body={`Everyone gets 7 days to vote. If more than half of the ${group.members.length} people say yes, the trip is deleted for everyone, its maker too.`}
          confirmLabel="Start the vote"
          onConfirm={() => run(confirm.vote.id, () => groups.startTripVote(group.id, confirm.vote.id), "Couldn't start the vote.")}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
