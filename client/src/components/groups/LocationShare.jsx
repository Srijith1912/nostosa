import { Suspense, lazy, useEffect, useState } from "react";
import { ExternalLink, Maximize2, Navigation } from "lucide-react";
import { Avatar, Button, Dialog } from "../ui";
import { listLocations, stopLocation } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { MAX_SHARE_MINUTES, askToNotify, forgetStopped, startSharing, stopSharing, stoppedWhy, untilText, useShares } from "../../utils/liveLocation";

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
    // Asked now, while the tap still counts (phones only allow it then): the
    // notification that keeps the share in sight
    const notice = askToNotify();
    try {
      await askForSpot();
      await notice;
      forgetStopped(group.id);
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
  const [big, setBig] = useState(false);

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
  // Still on the map from earlier although this device isn't sharing (location
  // access turned off, another device, the app closed before Stop): it can
  // still be taken down
  const leftOver = !mine && list.find((l) => l.mine);
  const why = !mine && !leftOver ? stoppedWhy(group.id) : "";

  return (
    <div id="location" className="scroll-mt-4 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-raised text-sky-soft light:text-sky-deep" aria-hidden="true">
          <Navigation size={19} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold text-text">Share my location</span>
          <span className="block text-[13px] text-text-muted">
            {mine
              ? `Sharing ${untilText(mine.until)}, while the app is open`
              : leftOver
                ? `Your last spot is still showing (${agoText(leftOver.at)})`
                : "Only with this group, off until you turn it on"}
          </span>
        </span>
        {mine || leftOver ? (
          <Button variant="secondary" className="!h-9 !px-4 shrink-0" onClick={stop}>Stop</Button>
        ) : (
          <Button className="!h-9 !px-4 shrink-0" onClick={() => setAsking(true)}>Share</Button>
        )}
      </div>

      {why === "denied" && (
        <p className="mt-2 text-[13px] text-text-2">Sharing stopped: location access is off for Nostosa on this device.</p>
      )}
      {state.error && <p role="alert" className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">{state.error}</p>}
      {list.length > 0 && (
        <>
          <div className="relative">
            <Suspense fallback={<div className="mt-3 h-[220px] rounded-card bg-raised" />}>
              <LocationMap locations={list} onPick={(l) => window.open(mapsLink(l), "_blank", "noopener")} />
            </Suspense>
            <button
              type="button"
              onClick={() => setBig(true)}
              aria-label="Open the map full screen"
              title="Full screen"
              className="absolute right-2 top-5 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-text shadow-float hover:bg-raised"
            >
              <Maximize2 size={17} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-xs text-text-muted">Tap a picture to open that spot in Google Maps.</p>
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

      {big && (
        <Dialog label="Map of who's sharing" onClose={() => setBig(false)} className="flex h-[86dvh] max-w-3xl flex-col p-3 sm:p-4">
          <h2 className="px-1 pr-12 font-display text-lg font-semibold text-text">Who's sharing in {group.name}</h2>
          <p className="px-1 text-xs text-text-muted">Tap a picture to open that spot in Google Maps.</p>
          <div className="min-h-0 flex-1">
            <Suspense fallback={<div className="mt-3 h-full rounded-card bg-raised" />}>
              <LocationMap locations={list} tall onPick={(l) => window.open(mapsLink(l), "_blank", "noopener")} />
            </Suspense>
          </div>
        </Dialog>
      )}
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
