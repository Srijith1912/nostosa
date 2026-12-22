import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Night Departure's ground colour (--bg in index.css)
const NIGHT = "#1A1F33";

export default defineConfig({
  plugins: [
    react(),
    // The installable app (roadmap 4): a manifest, and a service worker that
    // keeps the app's own files so it opens without a connection. Trips are
    // read offline from the copies in utils/offline.js, not from this cache.
    VitePWA({
      registerType: "prompt", // UpdatePrompt asks before reloading, so no edit is lost
      injectRegister: false,
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "Nostosa",
        short_name: "Nostosa",
        description: "Plan trips with AI, keep them with a map and a packing list, and read them offline.",
        start_url: "/trips",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: NIGHT,
        theme_color: NIGHT,
        categories: ["travel"],
        icons: [
          { src: "/pwa-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
          { name: "My trips", url: "/trips", icons: [{ src: "/pwa-192.png", sizes: "192x192" }] },
          { name: "Plan a trip", url: "/planner", icons: [{ src: "/pwa-192.png", sizes: "192x192" }] },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // mapbox-gl (1.6 MB) is only fetched by pages with a map, and maps need a
        // connection anyway; it's kept the first time it's used (below).
        globIgnores: ["**/mapbox-gl-*.js"],
        navigateFallback: "/index.html",
        // The API (Google's sign-in post included) always goes to the network
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/mapbox-gl-[^/]+\.js$/.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "map-code", expiration: { maxEntries: 2 } },
          },
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com",
            handler: "StaleWhileRevalidate",
            options: { cacheName: "google-fonts-css" },
          },
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.gstatic.com",
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts",
              expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Trip and post photos, so a trip opened before still has its pictures
            urlPattern: ({ request, url }) =>
              request.destination === "image" &&
              ["upload.wikimedia.org", "images.pexels.com", "res.cloudinary.com"].includes(url.hostname),
            handler: "CacheFirst",
            options: {
              cacheName: "photos",
              expiration: { maxEntries: 150, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    // Always 5173, or say the port is taken. The Mapbox token only allows this
    // address, so on another port the map comes up blank.
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:5000",
    },
  },
});
