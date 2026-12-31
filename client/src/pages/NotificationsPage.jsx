import { useCallback, useEffect, useState } from "react";
import Layout from "../components/Layout";
import NotificationList from "../components/notifications/NotificationList";
import { Button } from "../components/ui";
import { listNotifications, markRead } from "../services/notificationService";
import { errorText } from "../services/serverStatus";

// Every bell line from the last 90 days, 40 at a time. Opening it marks them read.
export default function NotificationsPage() {
  const [items, setItems] = useState(null); // null while loading
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (before) => {
    setBusy(true);
    setError("");
    try {
      const d = await listNotifications(before);
      setItems((all) => (before ? [...(all || []), ...d.items] : d.items));
      setMore(Boolean(d.more));
      if (!before && d.unread) {
        markRead()
          .then(() => window.dispatchEvent(new Event("nostosa:bell")))
          .catch(() => {});
      }
    } catch (err) {
      setError(errorText(err, "Couldn't load your notifications."));
      setItems((all) => all || []);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[640px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Notifications</h1>
        {error && (
          <p role="alert" className="mt-4 text-sm text-coral-soft light:text-coral-deep">
            {error}
          </p>
        )}
        <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
          {items === null ? (
            <p role="status" className="px-4 py-6 text-sm text-text-2">
              Loading…
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-text-2">Nothing yet. Invites, requests and news from your groups show up here.</p>
          ) : (
            <div className="-mt-px">
              <NotificationList items={items} onChange={setItems} onError={setError} />
            </div>
          )}
        </div>
        {more && (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" disabled={busy} onClick={() => load(items[items.length - 1]?.id)}>
              {busy ? "Loading…" : "Show earlier"}
            </Button>
          </div>
        )}
      </div>
    </Layout>
  );
}
