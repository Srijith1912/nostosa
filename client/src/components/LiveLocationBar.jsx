import { Link } from "react-router-dom";
import { stopLocation } from "../services/groupService";
import { stopSharing, untilText, useShares } from "../utils/liveLocation";

// Always in sight while this device shares its location, so it isn't forgotten:
// a bar at the top on phones (Layout puts it under the navbar; a group's
// screens put it above their header) and, with floating, a pill in the
// laptop's corner. Tap the words for the group's location part, Stop to end it.
export default function LiveLocationBar({ floating = false }) {
  const shares = useShares();
  const ids = Object.keys(shares);
  if (!ids.length) return null;
  const one = ids.length === 1 ? shares[ids[0]] : null;
  const to = `/groups/${ids[0]}?view=info#location`;
  const stopAll = () =>
    ids.forEach((id) => {
      stopSharing(id);
      stopLocation(id).catch(() => {});
    });
  const words = one ? (
    <>
      Sharing your location with <b className="font-semibold">{one.name || "your group"}</b> · {untilText(one.until)}
    </>
  ) : (
    <>Sharing your location with {ids.length} groups</>
  );
  const dot = (
    <span aria-hidden="true" className="relative flex h-2.5 w-2.5 shrink-0">
      <span className="absolute inline-flex animate-ping motion-reduce:animate-none h-full w-full rounded-full bg-coral opacity-60" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-coral" />
    </span>
  );

  if (floating) {
    return (
      <div role="status" className="fixed bottom-5 left-5 z-40 hidden max-w-[460px] items-center gap-2 rounded-full border border-coral/40 bg-surface py-1.5 pl-4 pr-1.5 text-[13px] text-text shadow-float lg:flex">
        {dot}
        <Link to={to} className="min-w-0 truncate hover:underline">
          {words}
        </Link>
        <button type="button" onClick={stopAll} className="h-8 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold text-text hover:bg-raised">
          Stop
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="flex min-h-[44px] items-center gap-2.5 border-y border-coral/40 bg-surface px-4 text-[13px] text-text lg:hidden">
      {dot}
      <Link to={to} className="min-w-0 flex-1 py-1.5 leading-snug">
        {words}
      </Link>
      <button type="button" onClick={stopAll} className="h-8 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold text-text">
        Stop
      </button>
    </div>
  );
}
