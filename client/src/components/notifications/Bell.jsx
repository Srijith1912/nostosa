import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell as BellIcon } from "lucide-react";
import { listNotifications, markRead, unreadCount } from "../../services/notificationService";
import NotificationList from "./NotificationList";
import { errorText, isOffline } from "../../services/serverStatus";

// The bell in the navbar: a count of what's new, and a list that opens under
// it. It checks every minute while the page is in view (the free server can't
// push), when you come back to the tab, and when a page fires "nostosa:bell".
// Opening the list marks it read. It shows the latest few; See all opens
// the Notifications page.

const SHOWN = 8;

const EVERY = 60_000;

export default function Bell({ className = "" }) {
  const location = useLocation();
  const [count, setCount] = useState(0);
  // Something new came in: the bell rings and the number pops (key changes).
  // Not for the first count after a page opens (the bell is made again on
  // every page), only when a later check finds more.
  const [bump, setBump] = useState(0);
  const lastCount = useRef(null);
  const [openOn, setOpenOn] = useState(null); // the page it was opened on
  const open = openOn === location.pathname;
  const [list, setList] = useState({ loading: false, items: [], error: "" });
  const box = useRef(null);
  const panelId = useId();

  const check = useCallback(() => {
    if (document.visibilityState === "hidden" || isOffline()) return;
    unreadCount()
      .then((n) => {
        if (lastCount.current !== null && n > lastCount.current) setBump((b) => b + 1);
        lastCount.current = n;
        setCount(n);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const t = setInterval(check, EVERY);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("online", check);
    // A page that has just put lines to rest (the chat, say) asks for a fresh count
    window.addEventListener("nostosa:bell", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("online", check);
      window.removeEventListener("nostosa:bell", check);
    };
  }, [check]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpenOn(null);
    const onKey = (e) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const load = async () => {
    setList((l) => ({ ...l, loading: true, error: "" }));
    try {
      const d = await listNotifications();
      setList({ loading: false, items: d.items, error: "" });
      const rest = (n) => {
        lastCount.current = n;
        setCount(n);
      };
      if (d.unread) markRead().then(rest).catch(() => {});
      else rest(0);
    } catch (err) {
      setList((l) => ({ ...l, loading: false, error: errorText(err, "Couldn't load your notifications.") }));
    }
  };

  const toggle = () => {
    if (open) {
      setOpenOn(null);
      return;
    }
    setOpenOn(location.pathname);
    load();
  };

  const label = count ? `Notifications, ${count} new` : "Notifications";

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        title="Notifications"
        aria-expanded={open}
        aria-controls={panelId}
        className={`relative w-11 h-11 inline-flex items-center justify-center rounded-full border transition ${className}`}
      >
        <BellIcon key={`ring${bump}`} size={18} aria-hidden="true" className={bump ? "bell-ring" : ""} />
        {count > 0 && (
          <span key={`pop${bump}`} aria-hidden="true" className="badge-pop absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-coral-ink text-[10px] font-bold flex items-center justify-center">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="menu-grow origin-top-right fixed inset-x-4 top-[76px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem] max-h-[calc(100dvh-96px)] overflow-y-auto bg-surface border border-line rounded-card shadow-float text-left"
        >
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="font-display text-lg font-semibold text-text">Notifications</h2>
            <Link to="/notifications" onClick={() => setOpenOn(null)} className="text-[13px] font-semibold text-amber-soft light:text-amber-deep hover:underline">See all</Link>
          </div>
          {list.error && <p role="alert" className="px-4 pb-2 text-sm text-coral-soft light:text-coral-deep">{list.error}</p>}
          {list.loading && !list.items.length ? (
            <p role="status" className="px-4 pb-4 text-sm text-text-2">Loading…</p>
          ) : !list.items.length ? (
            <p className="px-4 pb-5 text-sm text-text-2">Nothing yet. Invites, requests and news from your groups show up here.</p>
          ) : (
            <>
              <NotificationList
                items={list.items.slice(0, SHOWN)}
                onChange={(shown) => setList((l) => ({ ...l, items: [...shown, ...l.items.slice(SHOWN)] }))}
                onError={(error) => setList((l) => ({ ...l, error }))}
                onOpen={() => setOpenOn(null)}
              />
              <div className="border-t border-line-soft px-4 py-3">
                <Link to="/notifications" onClick={() => setOpenOn(null)} className="flex h-10 items-center justify-center rounded-full border border-line text-sm font-semibold text-text hover:bg-raised">
                  See all notifications
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
