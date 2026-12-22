import { useEffect, useId, useState } from "react";
import { ArrowLeft, ChevronDown, Map as MapIcon } from "lucide-react";
import { Button, Dialog } from "../ui";
import { getTripById } from "../../services/tripService";
import { errorText } from "../../services/serverStatus";

// Pick something to share in the chat: one of the group's trips, a day of it,
// or a single stop. onPick({ kind, trip, day?, stop? }).
export default function ShareToChatDialog({ trips, onPick, onClose }) {
  const titleId = useId();
  const [tripId, setTripId] = useState(trips.length === 1 ? trips[0].id : null);
  const [loaded, setLoaded] = useState({ id: null, trip: null, error: "" });
  const [openDay, setOpenDay] = useState(0);

  useEffect(() => {
    if (!tripId) return undefined;
    let live = true;
    getTripById(tripId)
      .then((d) => live && setLoaded({ id: tripId, trip: d.trip || d, error: "" }))
      .catch((err) => live && setLoaded({ id: tripId, trip: null, error: errorText(err, "Couldn't open that trip.") }));
    return () => {
      live = false;
    };
  }, [tripId]);

  const trip = loaded.id === tripId ? loaded.trip : null;
  const days = trip?.generatedItinerary?.days || [];
  const pick = (share) => {
    onPick(share);
    onClose();
  };

  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <div className="p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Share in the chat</h2>
        {!tripId ? (
          trips.length === 0 ? (
            <p className="mt-3 text-sm text-text-2">The group has no trips yet. Add one on the Trips tab, then share it here.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-text-2">Pick one of the group's trips.</p>
              <ul className="mt-4 divide-y divide-line rounded-card border border-line">
                {trips.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setTripId(t.id)} className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-raised">
                      <MapIcon size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{t.title}</span>
                        <span className="block truncate text-[13px] text-text-muted">{t.destination}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )
        ) : (
          <>
            {trips.length > 1 && (
              <button type="button" onClick={() => setTripId(null)} className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-text-2 hover:text-text">
                <ArrowLeft size={16} aria-hidden="true" /> All trips
              </button>
            )}
            {loaded.error && loaded.id === tripId && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{loaded.error}</p>}
            {!trip && !loaded.error && <p role="status" className="mt-3 text-sm text-text-muted">Opening the trip…</p>}
            {trip && (
              <div className="mt-2">
                <div className="flex items-center gap-3 rounded-card border border-line p-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{trip.title}</span>
                    <span className="block text-[13px] text-text-muted">The whole trip</span>
                  </span>
                  <Button variant="light" className="!h-9 !px-4" onClick={() => pick({ kind: "trip", trip: trip._id, label: trip.title })}>Share</Button>
                </div>
                <p className="mt-4 mb-2 text-[13px] font-semibold text-text-2">Or a day, or one stop</p>
                <ul className="max-h-[45vh] overflow-y-auto space-y-2">
                  {days.map((day, d) => (
                    <li key={d} className="rounded-card border border-line">
                      <div className="flex items-center gap-2 p-2 pl-3">
                        <button
                          type="button"
                          onClick={() => setOpenDay(openDay === d ? -1 : d)}
                          aria-expanded={openDay === d}
                          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-text-muted transition-transform ${openDay === d ? "" : "-rotate-90"}`} />
                          <span className="text-sm font-semibold leading-snug break-words">Day {d + 1}{day.theme ? `: ${day.theme}` : ""}</span>
                        </button>
                        <Button variant="secondary" className="!h-9 !px-3" onClick={() => pick({ kind: "day", trip: trip._id, day: d, label: `Day ${d + 1}${day.theme ? `: ${day.theme}` : ""}` })}>Share day</Button>
                      </div>
                      {openDay === d && (
                        <ul className="border-t border-line-soft">
                          {(day.activities || []).map((a, s) => (
                            <li key={s}>
                              <button
                                type="button"
                                onClick={() => pick({ kind: "stop", trip: trip._id, day: d, stop: s, label: a.title })}
                                className="flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-raised"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block leading-snug break-words">{a.title}</span>
                                  {a.time && <span className="mt-0.5 block text-[12px] text-text-muted">{a.time}</span>}
                                </span>
                                <span className="shrink-0 text-[13px] font-semibold text-amber-soft light:text-amber-deep">Share</span>
                              </button>
                            </li>
                          ))}
                          {!(day.activities || []).length && <li className="px-3 py-2 text-[13px] text-text-muted">No stops on this day.</li>}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
