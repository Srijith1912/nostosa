import { Suspense, lazy, useEffect, useState } from "react";
import { ExternalLink, Navigation } from "lucide-react";
import { Avatar, Button, Dialog } from "../ui";
import { listLocations, stopLocation } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { MAX_SHARE_MINUTES, startSharing, stopSharing, untilText, useShares } from "../../utils/liveLocation";

// Group info's "Share my location": who in the group is sharing right now, on
// a map (with a plain list under it), and your own share: start it for a time
// you pick (up to 8 hours) or until you stop, or stop it. It's sent only while
// Nostosa is open on this device (components/LocationSharer.jsx).

const LocationMap = lazy(() => import("./LocationMap"));
const EVERY = 30000;

const QUICK = [
  { minutes: 15, label: "15 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: MAX_SHARE_MINUTES, label: "8 hours" },
];
const BOX = "mt-1 h-11 w-full rounded-xl border border-line bg-bg px-3 text-base text-text focus:border-accent focus:outline-none";

const agoText = (at) => {
  const mins = Math.round((Date.now() - new Date(at).getTime()) / 60000);
  return mins < 1 ? "just now" : mins === 1 ? "1 min ago" : `${mins} min ago`;
};
const mapsLink = (l) => `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;

// Asking the browser first, so a "no" is caught before anything is saved
const askForSpot = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("none"));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 });
  });

function ShareDialog({ group, onClose, onStarted }) {
  const [hours, setHours] = useState("1");
  const [mins, setMins] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = (Number(hours) || 0) * 60 + (Number(mins) || 0);
  const whole = /^\d*$/.test(hours) && /^\d*$/.test(mins);
  const problem = !whole ? "Whole hours and minutes only." : total > MAX_SHARE_MINUTES ? "8 hours is the longest." : "";

  const start = async (minutes) => {
    setBusy(true);
    setError("");
    try {
      await askForSpot();
      startSharing(group.id, group.name, minutes);
      onStarted();
    } catch (err) {
      setError(
        err?.code === 1
          ? "Location is off for Nostosa. Turn it on in your browser's or phone's settings, then try again."
          : "Couldn't find where you are. Try again outside or near a window.",
      );
      setBusy(false);
    }
  };

  return (
    <Dialog label="Share my location" onClose={onClose} className="max-w-sm p-5">
      <h2 className="font-display text-xl font-semibold text-text">Share my location</h2>
      <p className="mt-1 text-sm text-text-2">With {group.name} only. It updates while Nostosa is open on this device.</p>
      <div role="group" aria-label="Quick picks" className="mt-4 flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Button key={q.minutes} variant="secondary" className="!h-10" disabled={busy} onClick={() => start(q.minutes)}>
            {q.label}
          </Button>
        ))}
        <Button variant="secondary" className="!h-10" disabled={busy} onClick={() => start(null)}>
          Until I stop
        </Button>
      </div>
      <p className="mt-4 text-sm font-semibold text-text">Or your own time</p>
      <div className="mt-1 flex items-end gap-2">
        <label className="w-20 text-xs font-semibold text-text-2">
          Hours
          <input inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value.trim())} className={BOX} />
        </label>
        <label className="w-20 text-xs font-semibold text-text-2">
          Minutes
          <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.trim())} className={BOX} />
        </label>
        <Button className="!h-11" disabled={busy || Boolean(problem) || total < 1} onClick={() => start(total)}>
          {busy ? "Starting…" : "Share"}
        </Button>
      </div>
      {(problem || error) && (
        <p role="alert" className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">
          {problem || error}
        </p>
      )}
    </Dialog>
  );
}

export default function LocationShare({ group }) {
  const shares = useShares();
  const mine = shares[group.id] || null;
  const [state, setState] = useState({ list: null, error: "" });
  const [asking, setAsking] = useState(false);
  const [tick, setTick] = useState(0);

  // From the chat's ＋ (…?view=info#location): straight to this part
  useEffect(() => {
    if (window.location.hash === "#location") document.getElementById("location")?.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.visibilityState === "hidden") return;
      listLocations(group.id)
        .then((list) => live && setState({ list, error: "" }))
        .catch((err) => live && setState((s) => ({ ...s, error: s.list ? "" : errorText(err, "Couldn't load the map.") })));
    };
    load();
    const t = setInterval(load, EVERY);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [group.id, tick]);

  const stop = async () => {
    stopSharing(group.id);
    await stopLocation(group.id).catch(() => {});
    setTick((n) => n + 1);
  };

  const list = state.list || [];
  const others = list.filter((l) => !l.mine);

  return (
    <div id="location" className="scroll-mt-4 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-raised text-sky-soft light:text-sky-deep" aria-hidden="true">
          <Navigation size={19} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold text-text">Share my location</span>
          <span className="block text-[13px] text-text-muted">{mine ? `Sharing ${untilText(mine.until)}, while the app is open` : "Only with this group, off until you turn it on"}</span>
        </span>
        {mine ? (
          <Button variant="secondary" className="!h-9 !px-4 shrink-0" onClick={stop}>Stop</Button>
        ) : (
          <Button className="!h-9 !px-4 shrink-0" onClick={() => setAsking(true)}>Share</Button>
        )}
      </div>

      {state.error && <p role="alert" className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">{state.error}</p>}
      {list.length > 0 && (
        <>
          <Suspense fallback={<div className="mt-3 h-[220px] rounded-card bg-raised" />}>
            <LocationMap locations={list} />
          </Suspense>
          <ul className="mt-2 divide-y divide-line-soft">
            {list.map((l) => (
              <li key={l.user.id} className="flex min-h-[52px] items-center gap-3 py-1.5">
                <Avatar name={l.user.name} src={l.user.profilePicture} seed={l.user.id} size={32} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-semibold text-text">{l.mine ? "You" : l.user.name}</span>
                  <span className="block text-xs text-text-muted">
                    Updated {agoText(l.at)} · {untilText(l.until)}
                  </span>
                </span>
                {!l.mine && (
                  <a href={mapsLink(l)} target="_blank" rel="noreferrer" aria-label={`Open ${l.user.name}'s spot in Maps`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 hover:bg-raised hover:text-text">
                    <ExternalLink size={17} aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {state.list && !list.length && !mine && <p className="mt-2 text-[13px] text-text-muted">Nobody is sharing right now.</p>}
      {mine && !others.length && state.list && <p className="mt-2 text-[13px] text-text-muted">Nobody else is sharing right now.</p>}

      {asking && (
        <ShareDialog
          group={group}
          onClose={() => setAsking(false)}
          onStarted={() => {
            setAsking(false);
            setTimeout(() => setTick((n) => n + 1), 2500); // the first point, once it's sent
          }}
        />
      )}
    </div>
  );
}
