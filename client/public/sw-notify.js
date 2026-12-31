// Loaded by the app's service worker (vite.config.js importScripts).
// A tap on a Nostosa notification (the "sharing your location" one) opens the
// page it names, in an open Nostosa window if there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
      const open = all.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) return open.focus().then((c) => (c && "navigate" in c ? c.navigate(url) : null));
      return self.clients.openWindow(url);
    }),
  );
});
