# Nostosa AI ✈️

An AI-powered travel planning web app where users generate personalized itineraries with a conversational AI assistant, save trips, explore curated destinations on an interactive map, and share travel posts through a social community feed with comments, follows, and bookmarks.

🌍 **Live App:** https://nostosa.vercel.app

---

## Features

### AI trip planning
- **AI Trip Planner** — Generate day-by-day itineraries (OpenAI `gpt-4o`) from destination, budget, duration, interests, travel style, and an optional start date.
- **AI Chat Assistant** — Conversational refinement of your itinerary: add food experiences, swap activities, change the pace, or brainstorm a destination before you start. Updates the itinerary in place, with quick-reply chips.
- **Editable saved trips** — Every saved itinerary is fully editable: hand-edit the summary, day themes, and each activity (time, title, description, mappable place); add/remove/reorder activities and whole days; edit tips — or hit **Refine with AI** to have the assistant reshape the trip, then review and save. It's genuinely your itinerary.
- **Real-place validation** — Mapbox Geocoding + an AI "Did you mean…" check (parallel) catch fake/typo'd destinations before generation. Debounced destination autocomplete on the planner and hero search.
- **AI packing list** — Each itinerary comes with a categorized packing checklist you can tick off, **remove items from, and add your own to** (saved per trip).
- **Weather forecast**: the trip's own days when they're within about 16 days, otherwise the next 5 days (Open-Meteo, free, no key).
- **Trip dates** — Optional start date auto-computes the end date from the trip length.

### Maps & photos
- **Interactive Map** — Genuinely mappable stops are pinned with **place-name labels**, colour-coded by day, with a per-day filter and clickable popups (a place visited twice gets one pin listing both visits). Coordinates are resolved server-side from **Wikipedia** (landmarks), falling back to **OpenStreetMap/Nominatim** (restaurants, markets, venues), and only accepted when the name matches and the spot is within day-trip range — anything uncertain is left off rather than guessed. Every lookup is cached in MongoDB, so each place is resolved once for all users.
- **Attractive photography** — Destination and activity images come from Pexels, with Wikipedia and a curated set as fallbacks.
- **Cards ↔ Timeline** — Toggle the day-by-day plan between a card stack and a vertical timeline.

### Social
- **Community Feed** — Sticky three-column layout with **Latest / Trending / Voyagers-you-follow** tabs, expand-on-focus composer, animated pink heart-burst on like, staggered card entrances, and an end-of-feed marker.
- **Your posts, your call** — Edit a post after publishing (caption, photo, destination tag — marked "· edited"), **archive** it to pull it out of the feed and everyone else's view while keeping it in a private **Archived** tab you can restore from, or delete it outright.
- **Comments** — Inline, collapsible comment threads on every post, each individually likeable (delete your own, or any on your own post).
- **Voyagers (follow / unfollow)** — Own vocabulary instead of the usual "followers/following": your **Voyagers** follow you, and **Voyagers you follow** power a dedicated feed tab. Counts open list modals.
- **Bookmarks** — Save any post and revisit it from the **Saved** tab on your profile.
- **Recency-weighted Trending** — Ranks by likes + comments decayed by post age, so fresh popular posts surface.
- **Photos and trips in posts** — Up to 10 photos per post, one at a time with swipe or arrows, and an optional saved trip shown as a preview that opens its read-only page.
- **Shareable posts** — The Share button copies a link that opens the feed and scrolls to (and highlights) that exact post.
- **Image uploads** — Drag-and-drop uploads for posts and profile pictures via Cloudinary, with paste-a-URL as a fallback.

### Account
- **Authentication** — Email/password (JWT) with strong password rules (≥8 chars, uppercase, number, special char) and live validation, plus **Sign in with Google** (OAuth).
- **Profile with a globe** — You beside a slowly turning globe with your places as photo pins, and a **Dream passport** with a stamp for every trip you've saved. Spin it to land somewhere worth going. Posts, trips, bookmarks and a private **Archived** tab sit below.
- **My trips** — The trip under way or coming next, with a big countdown, packing progress, today's plan and the forecast; tabs for Upcoming, Past and Someday, search, sort and a year view. Duplicate a trip, give a someday trip its dates, post about a past one or plan it again. Deleting asks first and still offers Undo.
- **Trips on your profile, if you want** — Each trip has its own switch, off by default. Others only see a dated trip once it's over, so nobody can tell when you're away.
- **Settings** — Change password and email (both require current-password confirmation), plus theme, temperature unit and profile-globe preferences.
- **Public Explore landing** — Browse 20 curated destinations + a weekly AI-cached "Trending this week" strip without an account; sign up only when you want to plan or post.
- **Contact page** — A form (topic, name, email, message) wired to Formspree, with an email fallback.

### Look & feel
- **Warm editorial design** — Fraunces serif headlines over a pine / golden-ochre / blossom palette on warm paper; magenta accents live where people and passions are (likes, destination tags, interests).
- **Dark & light themes** — sun/moon toggle in the navbar; preference persists and defaults to your system setting, with no flash on load.
- **A voice, not a template** — headlines and prompts rotate from a pool of ~10 editorial lines each, and landing/login/signup pull a random scenic hero photo from a 24-image gallery — so the site never greets you the same way twice. Feed cards rise in with staggered motion; likes burst pink.

> **Optional integrations degrade gracefully:** without their keys, image upload falls back to URL-paste, the weather card and Google button hide, and photos fall back to Wikipedia/curated images — the app still runs.

---

## Tech Stack

**Frontend**
- React + Vite
- Tailwind CSS with a CSS-variable design system — warm paper / deep pine / golden ochre / blossom magenta / espresso ink, with role-tuned **light & dark themes** behind a single `.dark` class
- Fraunces (serif display) + Inter (body) via Google Fonts
- React Router v6, Axios
- react-map-gl v7 + Mapbox GL JS
- Google Identity Services (Sign in with Google)

**Backend**
- Node.js + Express.js
- MongoDB Atlas + Mongoose
- JSON Web Tokens (JWT), bcryptjs

**APIs & services**
- OpenAI API — `gpt-4o` (itinerary generation, chat refinement, weekly trending) · `gpt-4o-mini` (typo correction). JSON structured-output mode.
- Mapbox — Geocoding, Maps, autocomplete
- Open-Meteo: weather forecasts and a keyless place search (backs up Mapbox for the destination dropdown)
- Pexels — photography (server-side key) · Wikipedia — fallback photos, and destination suggestions Mapbox misses (lakes, deserts, mountains, local names like "Wien")
- Cloudinary — unsigned image uploads
- Google OAuth 2.0 — third-party sign-in

**Deployment**
- Frontend: Vercel · Backend: Render · Database: MongoDB Atlas

---

## Getting Started

### Prerequisites
- Node.js v18+
- MongoDB Atlas account, OpenAI API key, Mapbox public token
- *(Optional)* Cloudinary, Pexels, and Google OAuth credentials for the extra features

### Installation

```bash
git clone https://github.com/Srijith1912/nostosa.git
cd nostosa

# backend
cd server && npm install

# frontend
cd ../client && npm install
```

### Environment variables

Full templates live in **`server/.env.example`** and **`client/.env.example`**.

`server/.env`:

```
PORT=5000
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
OPENAI_API_KEY=your_openai_api_key
CLIENT_URL=http://localhost:5173

# Optional — features hide/fallback if unset:
PEXELS_API_KEY=your_pexels_key                 # nicer photos
GOOGLE_CLIENT_ID=your_google_oauth_client_id   # Google sign-in (same id as client)
```

`client/.env`:

```
VITE_MAPBOX_TOKEN=your_mapbox_public_token
VITE_API_URL=                                  # blank in local dev (Vite proxies /api)

# Optional:
VITE_CLOUDINARY_CLOUD_NAME=your_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

### Run

```bash
# backend (from /server)
npm run dev        # nodemon, or: npm start

# frontend (from /client)
npm run dev
```

Frontend runs on `http://localhost:5173`, backend on `http://localhost:5000`.

> The live backend uses Render's free tier, which spins down after ~15 minutes idle. A GitHub Actions workflow (`.github/workflows/keep-alive.yml`) pings it every 10 minutes to keep cold starts rare — see [Keeping the backend warm](#keeping-the-backend-warm) below.

---

## Keeping the backend warm

Render's free tier puts the backend to sleep after ~15 minutes without traffic, so the first real request after a gap can take 30–60 seconds. `.github/workflows/keep-alive.yml` runs on a GitHub Actions schedule (every 10 minutes) and hits `GET /api/test` to keep it awake, for free.

- Runs automatically once this workflow is on `main` on GitHub — nothing to configure.
- Trigger it manually anytime from the repo's **Actions** tab (`Keep backend warm` → *Run workflow*).
- GitHub disables scheduled workflows after 60 days with no commits to the repo; if pings stop, re-enable it from the Actions tab.
- If the Render service URL ever changes, update it in `.github/workflows/keep-alive.yml`.

---

## Project Structure

```
nostosa/
├── .github/workflows/keep-alive.yml    # Scheduled ping so Render doesn't cold-start
│
├── client/                             # React frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── Avatar.jsx               # Image-or-initials gradient avatar
│   │   │   ├── DestinationInput.jsx     # Debounced Mapbox autocomplete
│   │   │   ├── GoogleSignInButton.jsx   # Sign in with Google (GIS)
│   │   │   ├── ItineraryEditor.jsx      # Manual day/activity/tip editor
│   │   │   ├── Layout.jsx / Navbar.jsx  # Navbar has the dark/light toggle
│   │   │   ├── MapView.jsx              # Mapbox map, labeled pins + day filter
│   │   │   ├── PackingList.jsx          # Editable packing checklist
│   │   │   ├── PlannerChat.jsx          # AI refinement chat popup
│   │   │   ├── PostCard.jsx             # Feed card: like/comment/save/share,
│   │   │   │                            # owner ⋮ menu + edit-post modal
│   │   │   ├── SmartImage.jsx           # Pexels → Wikipedia → curated fallback
│   │   │   └── WeatherStrip.jsx         # 5-day forecast
│   │   ├── contexts/AuthContext.jsx     # Auth state + useAuth()
│   │   ├── pages/                       # Explore, Feed, Login, Signup, Settings, Contact,
│   │   │                                # TripPlanner, TripDetail, SavedTrips, UserProfile
│   │   ├── services/                    # auth, explore, geo, post, trip, user, weather
│   │   └── utils/                       # cloudinary, copy (rotating editorial lines),
│   │   │                                # geocode, passwordRules, photo, wikiPhoto
│   ├── tailwind.config.js · vercel.json · vite.config.js
│
├── server/                             # Express backend
│   ├── controllers/                    # auth, explore, geo, photo, post, trip, user, weather
│   ├── data/destinations.js            # 20 curated destinations
│   ├── middleware/authMiddleware.js
│   ├── models/                         # User, Trip, Post, TrendingCache, GeoCache
│   ├── routes/                         # auth, explore, geo, photo, post, trip, user, weather
│   └── server.js
│
└── README.md
```

---

## API Endpoints

### Auth
| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Register (validates password rules) | No |
| POST | `/api/auth/login` | Login → JWT | No |
| POST | `/api/auth/google` | Verify Google ID token → JWT (find-or-create) | No |
| GET | `/api/auth/me` | Current user | Yes |
| PUT | `/api/auth/profile` | Update name / bio / picture / country / interests | Yes |
| PUT | `/api/auth/password` | Change password | Yes |
| PUT | `/api/auth/email` | Change email | Yes |

### Trips
| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| POST | `/api/trips/generate` | Generate AI itinerary | Yes |
| POST | `/api/trips/refine` | Conversational refinement | Yes |
| POST | `/api/trips/suggest-destination` | "Did you mean…" suggestions | Yes |
| POST | `/api/trips/save` | Save a trip | Yes |
| GET | `/api/trips` · `/api/trips/:id` | List / get trips | Yes |
| PUT | `/api/trips/:id` | Save edits: title, notes, dates (`startDate`) and/or the full edited itinerary | Yes |
| DELETE | `/api/trips/:id` | Delete a trip | Yes |
| PUT | `/api/trips/:id/profile` | Show the trip on your profile or hide it (`{ show }`); showing it turns its public link on | Yes |
| PUT | `/api/trips/:id/share` | Turn the public read-only link on or off (`{ enabled }` → `{ shareId }`) | Yes |
| GET | `/api/trips/shared/:shareId` | A shared trip, read-only (no notes) | No |
| GET | `/api/trips/shared/:shareId/pins` · `/weather` | Map pins and weather for a shared trip, from its own places and dates | No |

### Posts
| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| POST · GET | `/api/posts` | Create (caption, place, up to 10 photos, one of your trips) / list posts (archived excluded) | Yes |
| GET | `/api/posts/user/:userId` | Posts by a user · `?archived=true` for your own archive | Yes |
| PATCH | `/api/posts/:id` | Edit own post (caption / photos / place / trip) | Yes |
| DELETE | `/api/posts/:id` | Delete own post (permanent) | Yes |
| POST | `/api/posts/:id/archive` | Toggle archive on own post | Yes |
| POST | `/api/posts/:id/like` | Toggle like | Yes |
| POST · GET | `/api/posts/:id/comment` · `/comments` | Add / list comments | Yes |
| DELETE | `/api/posts/:id/comment/:commentId` | Delete a comment | Yes |
| POST | `/api/posts/:id/comment/:commentId/like` | Toggle like on a comment | Yes |
| POST | `/api/posts/:id/save` | Toggle bookmark | Yes |
| GET | `/api/posts/saved/me` | Current user's saved posts | Yes |

### Users (social graph)
| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| GET | `/api/users/:id` | Public profile + follow counts + isFollowing | Yes |
| GET | `/api/users/:id/trips` | All your own trips, or the ones someone shows on their profile (never one that's ahead or under way) | Yes |
| POST | `/api/users/:id/follow` | Toggle follow | Yes |
| GET | `/api/users/:id/followers` · `/following` | Follower / following lists | Yes |
| GET | `/api/users/me/feed` | Posts from people you follow | Yes |
| GET | `/api/users/me/suggested` | Up to 3 people to follow: shared interests first, then recent posters | Yes |

### Explore / Weather / Photos / Map
| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| GET | `/api/explore` | Curated destinations (continent / budget / vibe filters) | No |
| GET | `/api/explore/trending` | Weekly AI-cached trending destinations | No |
| GET | `/api/weather?city=&start=&days=` | Forecast: the trip's dates when within ~16 days, else the next 5 days (Open-Meteo) | Yes |
| GET | `/api/photos?query=` | Best landscape photo (Pexels proxy) | No |
| POST | `/api/geo/pins` | Coordinates for a trip's named places (Wikipedia → Nominatim, cached) | Yes |
| POST | `/api/geo/spots` | Coordinates and country for whole places, for the profile globe (cached) | Yes |
| GET | `/api/geo/suggest?q=` | Place suggestions with region and country (Open-Meteo, cached) | No |

---

## Roadmap

### Recently shipped (Nov 12, 2026)
- ✅ **Accurate map pins** — place lookup moved server-side to Wikipedia + OpenStreetMap with name and distance checks, cached in MongoDB. On a 60-case test across 15 destinations, all 57 real places landed within ~0.5 km of the real spot and the 3 vague or made-up ones were correctly left off (the previous Mapbox lookup put 9 of 27 within 1 km, often dropping the pin on the city centre). Map now fits to the pins, adds a per-day filter, merges repeat visits into one pin, and fixes unreadable hovered labels in dark mode.

### Recently shipped (Jul 29, 2026 — later same day)
- ✅ **Post edit / archive / delete** — owner-only "⋮" menu on every post card. Edit covers caption, photo and destination tag with an "· edited" marker; archive is reversible and hides the post from the feed, other people's view of your profile, their following feed and their bookmarks, surfacing it in a private **Archived** profile tab; delete is permanent.
- ✅ **Likeable comments** — individual comments can be liked/unliked, independent of post likes and the trending score.

### Recently shipped (Jul 29, 2026)
- ✅ Backend keep-alive via scheduled GitHub Actions ping (cuts Render free-tier cold starts)
- ✅ Removed a debug log that printed the MongoDB connection string on server start
- ✅ Docs cleanup — single root README (dropped the unused Vite boilerplate `client/README.md`), stale env-var comment fixed
- ✅ Finished the Nostosa rebrand internally (localStorage key prefixes)

### Recently shipped (Jul 13, 2026 — later same day)
- ✅ **Rebrand → Nostosa** (from WanderWise) + **Voyagers** social vocabulary
- ✅ **Editable saved trips** — full manual itinerary editor + AI refine on saved trips
- ✅ Quick-wins: dark-mode dropdown fix, circulating hero photos (24-image gallery), sticky feed rails + end marker, Formspree **Contact page**

### Recently shipped (Jul 13, 2026)
- ✅ Visual identity v2 — Fraunces serif + pine/ochre/blossom palette, italic-serif logotype
- ✅ Dark/light theme toggle (persisted, system-default, token-level theming)
- ✅ Rotating editorial copy (hero, feed, composer prompts)
- ✅ Profile header redesign (large avatar beside identity, cover removed)
- ✅ Fixed hero titles rendering dark over photos

### Recently shipped (Jul 8, 2026)
- ✅ Comments, follows + Following feed, bookmarks (Saved tab)
- ✅ Cloudinary image uploads (drag-drop) with URL-paste fallback
- ✅ AI packing list (editable), weather forecast, trip start/end dates
- ✅ Cards ↔ Timeline trip view
- ✅ Map reworked to labeled, proximity-accurate place pins
- ✅ Pexels photography with Wikipedia/curated fallbacks
- ✅ Recency-weighted Trending; share-to-post scroll
- ✅ Sign in with Google (OAuth)

### Planned — near-term
- [ ] Private (followers-only) profiles + user-set disappearing posts
- [ ] Location-aware Explore (nearby → in-country → international → trending) + likeable places
- [ ] Mobile audit → PWA (installable app)

### Planned — later
- [ ] Group trip planning & shared itineraries
- [ ] Expense splitting between travelers (Splitwise-style)
- [ ] Real-time direct messages
- [ ] Stories / live location sharing in groups
- [ ] Traveler matching

> Notes: an AI per-trip **cost estimate** and per-day **route lines** were prototyped and then removed — cost figures read as misleadingly precise (real expense-splitting is planned instead), and route lines added map clutter versus clean labeled pins.
