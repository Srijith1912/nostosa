# Nostosa: notes for Claude

Nostosa is an AI travel planner with a light social layer: users generate day-by-day itineraries, refine them by chatting, save and edit trips with a map, weather and a packing list, and share posts with other travellers ("Voyagers").
Live: https://nostosa.vercel.app · API: https://wanderwise-ai-backend.onrender.com (Render can't rename the URL; a custom domain will replace it).

**Current work: Phase 2, the UI redesign.** Follow `docs/DESIGN_SYSTEM.md` ("Night Departure" v2) for every visual change. Rebuild one page at a time in the order that file gives.

## Stack

- **client/**: React 19, Vite, React Router 7, Tailwind CSS **v3** (v4 was tried and dropped), Axios, mapbox-gl 3 with **react-map-gl@7** (v8+ breaks under Vite; don't upgrade).
- **server/**: Node 22, Express 5, Mongoose 9 (MongoDB Atlas), the OpenAI SDK (gpt-4o for generate/refine/trending, gpt-4o-mini for typo checks), JWT plus bcryptjs.
- **Hosting**: client on Vercel (`client/vercel.json` SPA rewrite), server on Render free tier (cold starts of 30–60s are expected).
- **Free data sources first**: Wikipedia, Wikidata and OpenStreetMap/Nominatim. Small paid APIs are fine when the benefit is clear.

## Run it

```bash
cd server && npm install && npm run dev      # http://localhost:5000 (nodemon)
cd client && npm install && npm run dev      # http://localhost:5173, proxies /api → :5000
cd client && npm run lint && npm run build   # run both before calling client work done
cd server && node scripts/checkPlaces.js     # place-matching accuracy check (live Wikipedia/OSM, ~2 min); exits 1 on a wrong match
```

Environment variables are documented in `client/.env.example` and `server/.env.example`. Optional integrations hide their UI when unset: Cloudinary, Google OAuth and Pexels. Without `RESEND_API_KEY` the Forgot password page says reset by email isn't switched on (for local testing, `EMAIL_LOG_LINKS=true` prints the email to the server console instead). Weather (Open-Meteo) needs no key. Without `VITE_MAPBOX_TOKEN` the map shows a message and the destination dropdown falls back to the server's Open-Meteo search. Never commit `.env` files or keys, and never log secrets (an old `console.log` once printed the Mongo URI).

## Layout

```
client/src/
  pages/        ExplorePage (public landing at /), TripPlannerPage, TripDetailPage, SavedTripsPage,
                FeedPage, UserProfilePage, SettingsPage, GroupsPage, NewGroupPage, GroupPage (+ GroupLinkPage),
                Login/Signup, ForgotPassword/ResetPassword,
                GoogleCallbackPage, Contact, Privacy
  components/   ui/ (the design kit), itinerary/ (DayCard, PlaceInfo, usePlaceInfo, useDayRoutes),
                settings/ (DeleteAccountDialog), feed/ (composer, post popup, carousel, side columns),
                profile/ (globe, intro, stamps, tiles, dialogs), trips/ (My trips: next up, cards, menu, year strip),
                groups/ (rows, join card, people, trips, invite and settings dialogs, the trip page's group bar), notifications/ (the bell),
                Navbar, Layout, PostCard, MapView, PlannerChat, ItineraryEditor, PackingList,
                WeatherStrip, DestinationInput, SmartImage, Avatar, GoogleSignInButton,
                AuthLayout (Login/Signup/reset: dusk panel, PasswordInput, PasswordRules, FormError)
  services/     one Axios module per API area (auth, trip, post, user, group, notification, explore, geo, weather)
  contexts/     AuthContext (the provider) and useAuth.js (the hook; import it from here)
  utils/        offline.js (trip copies for offline), pwa.js (install prompt, theme colour), useOnline.js,
                copy.js (rotating headlines + HERO_PHOTOS), photo.js / wikiPhoto.js, passwordRules.js,
                cloudinary.js, geocode.js, places.js (place info helpers), routes.js (walking routes)
  index.css     theme variables (R G B triplets) + component classes; tailwind.config.js maps them
server/
  server.js     Express app, CORS allowlist, mounts /api/* routes
  routes/ controllers/ models/ (User, Trip, Post, Group, GroupMessage, Notification, TripChange, TripSuggestion, TrendingCache, GeoCache, PlaceInfo) middleware/authMiddleware.js
  utils/        groups.js (group rules: roles, who leads next, the vote, notify), usernames.js,
                tripAccess.js (who may see, edit or suggest), tripChanges.js / tripLog.js (what changed),
                geo.js (Nominatim queue, name matching, caches), placeInfo.js (the place check),
                placeHours.js (opening hours per date), email.js (Resend), posts.js, trips.js
  scripts/      checkPlaces.js (accuracy check for place matching)
  data/destinations.js   20 curated Explore destinations (static, has vibe/budget/continent)
```

Routes: `/` Explore (public), `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/google`, `/contact`, `/privacy`, `/t/:shareId` (a trip shared by link, read-only) (public); `/planner`, `/feed`, `/profile/:userId`, `/settings`, `/trips`, `/trips/:id`, `/groups`, `/groups/new`, `/groups/:id`, `/g/:code` (a group's invite link) (protected). `/explore` redirects to `/`, `/dashboard` redirects to your own profile.

## Conventions and gotchas

- **Groups** (roadmap 5, step 1): `models/Group.js` holds members (leader, co-leaders, members, each with `joinedAt`), `requests` (waiting for a leader: asked, opened the link, or a member's invite they accepted), `invites` (waiting for the invited person), `inviteCode` and `deleteVote`. Kinds: **public** (listed, join straight away), **approval** (listed, a leader says yes), **private** (never listed; an invite by username or the link). A leader's invite, once accepted, lets you straight in; a member's needs a leader too. When the leader leaves, the co-leader who joined first leads, else the member who joined first; the last one out deletes the group. The leader can start a 7-day vote to delete; it passes when more than half of the members say yes. Changes go through `changeGroup` (`utils/groups.js`), which retries when two saves clash (`optimisticConcurrency`) and sends bell lines only after the save. Costs come in a later step.
- **Group chat** (step 3, `controllers/chatController.js`, `components/groups/ChatPanel.jsx`): `GroupMessage` (text, up to 4 photos, `replyTo`, a `share` card for one of the group's trips, a day or a stop, built on the server from the trip so it can't be faked). Everyone in the group reads the whole history; only the sender deletes a message (it stays as "Message deleted"). No live connection on the free server: the page asks `?after=<last id>` every 4 s while visible; `?before=` loads earlier pages of 40. Each message upserts one unread `chat` bell line per person per group (`data.count`, `data.last`); reading the chat puts it to rest and fires `nostosa:bell` so the bell re-counts. Photos are shrunk in the browser first (`shrinkImage` in `utils/cloudinary.js`). The group page's tabs are Chat (default), Trips, People.
- **Group trips** (step 2): a trip belongs to at most one group (`Trip.group`). The maker links it (a leader's goes straight in; a member's waits in `linkRequests` for a leader); leaders unlink it (it goes back to its maker) or the leader starts a 7-day vote to delete it (`tripVotes`, same rule as the group vote). A linked trip can't be deleted by its maker. `utils/tripAccess.js` decides who does what: the maker and the leaders edit; with the group's `editMode` "anyone" (the default) members send suggestions (`TripSuggestion`, the whole plan plus the version it started from) that a leader accepts; with "leaders" members only look. Notes stay the maker's alone (stripped for others). Every plan save carries `baseVersion`; a stale one gets 409 with the newer trip and who saved it (the clash dialog on Trip detail). Saves write `TripChange` lines ("Added X to day 2", `utils/tripChanges.js`) for "What changed", and one unread "changed" bell line per trip per person. `GET /api/trips` includes group trips (`mine: false`, `group`, `madeBy`); `?mine=1` gives only your own (pickers use it).
- **The bell** (`components/notifications/Bell.jsx`): `models/Notification.js` lines (90-day TTL) written by `notify()`; the words are made on the client by type. It polls `/api/notifications/count` every minute while the tab is visible (no live connection on the free server). Opening it marks everything read; answering an invite or a request marks its line read too.
- **Usernames** (`utils/usernames.js`): every account gets one (from the name, with digits if taken) at signup and in a start-up backfill; changeable in Settings. Lower-case, 3–20 of `a-z 0-9 . _`, unique (sparse index). `/api/users/search?q=` finds people to invite by username prefix or a word of the name.
- **Navbar:** the picture opens your profile; ☰ holds everything else on every screen size (the pages below `lg`, Settings, theme on phones, Get the app, Share, Contact, Privacy, Log out). "Get the app" sits in the bar until the app is installed (always when signed in; from `lg` up when signed out). The bell sits beside your picture when signed in.
- **Auth:** use the `useAuth()` hook. The user id is `user.id`, not `user._id`. Protected routes wait for `isLoadingAuth`, which prevents a redirect flicker on refresh. Login and signup honour `?next=`. `logout()` runs as a transition so "log out, then navigate" lands where you sent it, not on the protected page's login redirect.
- **Login tokens** are checked against the database on every protected call (`authMiddleware`): a deleted account's tokens stop working, and so does any token issued before `User.sessionsFrom` (a password reset sets it, logging out every device). A database error answers 503, never 401, so nobody gets logged out by a hiccup.
- **Google sign-in** is full-page (`ux_mode: "redirect"`), not a popup. Google posts to `/api/auth/google/redirect` on the site; `client/vercel.json` passes that path to Render so Google's `g_csrf_token` cookie arrives. The server checks the cookie, then sends the browser to `/auth/google?code=…`, and the app swaps the one-time code (2 minutes) at `/api/auth/google/exchange`. Both addresses (`https://nostosa.vercel.app/api/auth/google/redirect`, `http://localhost:5173/api/auth/google/redirect`) must be **Authorized redirect URIs** for the OAuth client in Google Cloud.
- **Password reset:** `/api/auth/password/forgot` answers the same whether or not the email has an account, and sends after answering. The link is `/reset-password#token=…` (a fragment, so it's never in a server log), works once for 30 minutes, and only its SHA-256 hash is stored. There's one email a minute per account and 30 an hour overall. Resend's test sender only delivers to the Resend account's own address, so emailing other people needs a verified domain (`EMAIL_FROM`).
- **Your data:** `GET /api/auth/me/export` (JSON download) and `DELETE /api/auth/me`. Deleting needs the password, or the account's email for a Google-only account. It removes trips and posts, and also the person's likes, comments, follows and others' saves of their posts. Uploaded photo files stay on Cloudinary (the Privacy page says so).
- **Place info** (roadmap 3): `server/utils/placeInfo.js` matches a stop by Wikipedia → Wikidata QID → Nominatim with `extratags`. The OSM result's `wikidata` tag must equal the article's QID ("verified"); otherwise a name match within 0.5 km counts as "partial". A Wikidata "permanently closed" (P5817/P3999) rejects a match; P576 doesn't (Hagia Sophia has it). Hours come from OSM `opening_hours`, evaluated per planned date with the `opening_hours` package; anything it can't read shows "Hours not confirmed". Results are cached in `PlaceInfo` (30 days, misses 7). The endpoint waits up to 6 s and answers `incomplete`; the client polls. Overpass isn't used (the main server refuses, mirrors are stale). Run `scripts/checkPlaces.js` after changing the matching.
- **Installable app and offline trips** (roadmap 4): `vite-plugin-pwa` in `vite.config.js` makes the manifest and a service worker that keeps the app's own files (not the API; mapbox-gl only once a map uses it). Trips are read offline from copies in localStorage (`utils/offline.js`, `nostosa:offline:*`): `getTrips`, `getTripById` and `getTripPlaces` save a copy on success and hand it back, marked `offline: { savedAt }`, only when there's **no answer** (a 401/404/500 never falls back). AuthContext keeps the login on the saved account copy the same way and checks again when the connection returns. A page showing the copy switches to the simple offline view (`components/offline/OfflineViews.jsx`: text only, no photos, maps or menus); `useLatest` fetches the real data in the background when the connection returns and the `LatestBar` offers "Show it". `usePlaceInfo` starts from the saved place info, so stop lines show at once. With `navigator.onLine` false the trip services hand back the copy without trying the network, and a load still running when the connection drops switches to it. The offline line under the navbar has Refresh (the installed app has no reload button). `errorText(err, fallback, offline)` says the `offline` text when the device has no connection (the Planner and the AI chat use it). Log out wipes the copies. Fonts are kept with the app (`src/assets/fonts`), not loaded from Google. Updates wait for the person to press Reload (`UpdatePrompt`). The service worker only runs in a build: test with `npm run build` and `vite preview`, not `npm run dev`. Icons come from `public/icon.svg` and `icon-maskable.svg`.
- **Pull to refresh** (`components/PullToRefresh.jsx`, in `Layout`): on touch screens, pulling down at the very top of a page reloads it (fresh online, the saved copies offline); the browser's own pull is off (`overscroll-behavior-y: contain`). A page holding unsaved work calls `usePullBlock(true)` (`utils/pullBlock.js`): Trip detail while editing, renaming or chatting; the Planner with a plan not saved or being made; a post being written. Pulls never start inside dialogs, the map, text fields or a box that scrolls by itself.
- **Walking routes** (`utils/routes.js`): Mapbox walking directions from the browser, cached in `nostosa:walk:…`. The token only works from the live site and localhost:5173; elsewhere it falls back to a straight-line estimate (×1.3, 1.3 m/s), shown with "about" and a dashed line.
- **Sleeping server:** the free Render server takes up to a minute to wake. `services/serverStatus.js` pings it when the site or a login page opens, holds the 90s limit for auth calls, and words the errors (`errorText`); `SlowNotice` explains the wait after 4s. Only a 401/403/404 clears a saved login, never a network failure. While the server is down, Render answers without CORS headers, so the console shows CORS errors that aren't CORS bugs.
- **Ids:** compare Mongo ObjectIds with `.toString()`. In Express, put specific routes (`/saved/me`, `/me/feed`) **before** `/:id` routes.
- **AI calls:** use `response_format: json_object` with a strict JSON shape in the prompt. Generation temperature is 0.45 and refine is 0.4. The generate prompt must return exactly N day objects, plus a `place` for each mappable activity (`""` when the activity isn't a real spot), an `imageQuery`, and a `packingList`. Refine returns `{ reply, updatedItinerary?, quickReplies[] }`. The per-activity cost estimates were removed on purpose; don't bring them back.
- **Destination dropdown** (`utils/geocode.js`): Mapbox (or the server's Open-Meteo search without a token) merged with Wikipedia prefix search, called from the browser. Wikipedia adds natural places and local names; its top place leads unless the geocoder has an exact name match. Wikipedia results are kept only when their short description reads like a place.
- **Map pins:** the client sends places to `POST /api/geo/pins`. The server looks them up on Wikipedia first, then Nominatim (a global 1 req/s queue), with name and distance checks, cached in `GeoCache`. Leaving a pin off is better than placing it wrong.
- **Dev port:** the client always runs on 5173 (`strictPort`). The Mapbox token only allows that address and the live site; anywhere else the tiles come back 403 and the map is blank.
- **Photos:** `<SmartImage query=…>` tries Pexels (server proxy), then Wikipedia, then curated fallbacks. Don't use `source.unsplash.com`; it's dead.
- **Posts** leave the API through `toPublicPost` (`server/utils/posts.js`): `images` is always filled in (old posts only have `imageUrl`), and `trip` is there only while that trip's public link is on. Attaching a trip turns its link on. Never populate an author's email.
- **Post colours:** `post.color` is a label colour name or `""` (plain). `boxClasses` in `components/ui/labels.js` tints the composer, the feed card and the open post; a words-only tile or popup uses it in place of its automatic colour. The server's list (`POST_COLORS` in `utils/posts.js`) must match `LABEL_COLORS`. Coloured chips on a post need `bg-surface` behind them to stay readable.
- **Trips on a profile** are off by default (`showOnProfile`). Switching one on turns its public link on; turning the link off takes it off the profile. Others never get a trip that's ahead or under way (`tripPhase` in `server/utils/trips.js`), so nobody can tell when someone is away.
- **Profile globe:** `POST /api/geo/spots` finds its places (names with a comma through Nominatim, single names through Wikipedia); an unsure one gets no pin. Mapbox draws the globe in perspective, so its zoom is worked out from the map's height (`place` in `ProfileGlobe.jsx`). Mapbox doesn't notice the hero changing height; call `map.resize()`. Full-page screenshots squash the globe: check it with a normal one.
- **Links into pages:** `/trips/:id?view=packing` and `?edit=1`, `/groups/:id?tab=trips|people`, `/groups/new?trip=<id>` (Plan with friends), `/feed?trip=<id>` (the post box starts with that trip), `/planner?destination=&duration=&budget=&pace=&travellers=&interests=`, and `/login?next=` (only paths on this site; see `utils/nextPath.js`).
- **Packing progress** lives in this browser (`nostosa:packing:<tripId>` and friends); `packingOf` in `components/trips/tripData.js` reads it the same way `PackingList` writes it.
- **Pasted photo links** are checked by loading the picture (`checkImageLink` in `utils/posts.js`), not by what the address looks like.
- **Popups** use `Dialog` / `ConfirmDialog` from `components/ui` (focus, Escape and scroll lock are handled), not `window.confirm`.
- **Likes and follows** are optimistic UI. Archived posts are visible only to their owner.
- **Theming:** colours come from CSS variables through Tailwind keys, so one class on `<html>` re-themes everything. Photo heroes need explicit white headings (a base `h1–h4` colour rule once overrode `text-white`). Tailwind also generates `group-hover:` variants for custom `@layer` rules; watch for dark-on-dark bugs.
- **Grids on phones:** give a grid `grid-cols-1` below its first breakpoint. Without it the one column sizes itself to its content, and a `truncate`d title (no wrapping) stretches it past the screen.
- **Trip dates and length** are edited together with the plan (`TripBasics` above `ItineraryEditor` on Trip detail). The server sets `duration` from the number of days and works out `endDate` after both have changed.
- **localStorage keys** use the `nostosa:` prefix.
- **Vocabulary:** followers are "Voyagers" and following is "Voyagers you follow". Itineraries are "trips".
- **Accessibility:** use real buttons, links and labels, `aria-label` on icon-only buttons, touch targets of at least 44px, and 4.5:1 text contrast.
- **No new heavy dependencies** without a reason. `lucide-react` is approved for icons in the redesign.

## Working style

- Keep changes scoped to the page or feature being asked for. Don't refactor unrelated files in the same pass.
- Before saying something is done, run `npm run lint` and `npm run build` in `client/`, load the page in the browser in both themes, and check it at 375px wide.
- Commit messages are short and imperative ("Redesign Explore hero"). Don't push or deploy unless asked; Vercel and Render auto-deploy from `main`.
- This repo is **public**. Planning notes, drafts and test credentials live in the private `nostosa-workspace` repo; don't copy them here.
