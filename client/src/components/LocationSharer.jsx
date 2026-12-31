import { useEffect, useRef } from "react";
import { useAuth } from "../contexts/useAuth";
import { shareLocation, stopLocation } from "../services/groupService";
import { clearShareNotice, noteStopped, showShareNotice, stopSharing, useShares } from "../utils/liveLocation";
import LiveLocationBar from "./LiveLocationBar";

// Sends this device's location to each group it's sharing with, about every
// 30 s, while the app is open and in view (no background sharing: a closed
// app stops sending, and the server lets the point go 15 minutes later).
// Mounted once, in App. Shares that run out, or that the server turns down
// (left the group, the time passed), stop here too.

const EVERY = 30000;

export default function LocationSharer() {
  const { user } = useAuth();
  const shares = useShares();
  const ids = Object.keys(shares).sort().join(",");
  const latest = useRef(null);
  const sharesRef = useRef(shares);
  useEffect(() => {
    sharesRef.current = shares;
  }, [shares]);

  useEffect(() => {
    if (!user || !ids || !navigator.geolocation) return undefined;
    let watch = null;
    let timer = null;
    let sentAt = 0;

    const send = async () => {
      const pos = latest.current;
      if (!pos) return;
      sentAt = Date.now();
      for (const [id, s] of Object.entries(sharesRef.current)) {
        if (s.until && new Date(s.until).getTime() <= Date.now()) {
          stopSharing(id);
          stopLocation(id).catch(() => {});
          continue;
        }
        try {
          await shareLocation(id, { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, until: s.until });
        } catch (err) {
          if ([400, 403, 404, 410].includes(err.response?.status)) stopSharing(id);
        }
      }
    };

    const start = () => {
      if (watch !== null || document.visibilityState === "hidden") return;
      watch = navigator.geolocation.watchPosition(
        (pos) => {
          const first = !latest.current;
          latest.current = pos;
          if (first || Date.now() - sentAt >= EVERY) send();
        },
        (err) => {
          // Permission taken away: nothing new can be sent, so the shares stop,
          // here and on the server (the last point doesn't linger for 15 minutes)
          if (err.code === err.PERMISSION_DENIED) {
            const gone = Object.keys(sharesRef.current);
            noteStopped(gone, "denied");
            gone.forEach((id) => {
              stopSharing(id);
              stopLocation(id).catch(() => {});
            });
          }
        },
        { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 },
      );
      timer = setInterval(send, EVERY);
    };
    const pause = () => {
      if (watch !== null) navigator.geolocation.clearWatch(watch);
      watch = null;
      clearInterval(timer);
      timer = null;
      latest.current = null;
    };
    const onVisible = () => (document.visibilityState === "hidden" ? pause() : start());

    start();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      pause();
    };
  }, [user, ids]);

  // The notification that says a share is on (replaced quietly when shares
  // change, closed when the last one ends)
  const notice = Object.entries(shares)
    .map(([id, s]) => `${id}:${s.until || ""}`)
    .sort()
    .join(",");
  useEffect(() => {
    if (user && notice) showShareNotice(sharesRef.current);
    else clearShareNotice();
  }, [user, notice]);

  // Laptops: a pill in the corner while a share is on (phones show a bar at the top)
  return user ? <LiveLocationBar floating /> : null;
}
