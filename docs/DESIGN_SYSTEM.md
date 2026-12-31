# Nostosa design system: "Night Departure" v2

The approved direction for the Phase 2 UI redesign (Dec 2026). Use this file as the spec when you rebuild any page.
The visual mockups live in a Claude Design canvas (page "Night Departure — all pages"):
https://claude.ai/artifact/LEuFRJ3gyZw41KwUL7hdXN. This document is the source of truth for code. When the two disagree, follow this file and say so.

## 1. Direction in one paragraph

Night Departure is a **twilight** look, not a black one. The page ground is a deep indigo-slate. Surfaces are a step lighter, and every page has a few **colourful labels** (sky, teal, violet, coral, amber, lime, blossom) that pick out categories, days, tags and people. The landing hero is a **real travel photo with a twilight tint**: the rotating hero photos under an indigo-to-peach wash, fading into the page at the bottom (§5.1). An **illustrated dusk scene** (purple-to-peach sky, setting sun, layered mountains, stars and a dotted flight path) carries the same mood in smaller decorative spots (§5.2). Headings use **Space Grotesk**, body text uses **Inter**, and the wordmark is a lowercase `nostosa` beside a small compass mark. A single warm **amber** is the call-to-action colour. Everything else uses the label palette sparingly.

What it replaces: the July 2026 "warm editorial" theme (Fraunces serif, pine/ochre/blossom on ivory) and the emoji icons in chips and tabs.

## 2. Tokens

### 2.1 Colour: themes

Dark ("Night") is the default theme. Light ("Daybreak") keeps the existing sun/moon toggle working. Daybreak uses the warm "Sand" palette (chosen Dec 13, 2026; the first, near-white paper glared). Define both as CSS variables holding `R G B` triplets, the same pattern `index.css` already uses, so Tailwind's `/opacity` modifiers keep working.

| Role | Token | Night (default) | Daybreak (light) | Use |
| --- | --- | --- | --- | --- |
| Page ground | `bg` | `#1A1F33` | `#EEE7DB` | `<body>`, page background |
| Surface | `surface` | `#222842` | `#F9F5EE` | cards, form bands, rails |
| Raised | `raised` | `#2A3150` | `#E4DCCE` | hovered rows, active nav item, chat bubbles |
| Border | `line` | `#363E5E` | `#D6CDBD` | card borders, dividers, input borders |
| Border (soft) | `line-soft` | `#2C3350` | `#E2DACC` | header bottom border |
| Text | `text` | `#F4EFE6` | `#1A1F33` | headings and body |
| Text 2 | `text-2` | `#D5D7E3` | `#3A4058` | secondary body, nav links |
| Muted | `muted` | `#B4B8CC` | `#555B73` | meta lines, captions, placeholders |
| Accent (CTA) | `accent` | `#F4A85C` | `#F4A85C` | primary buttons, active underline, links |
| On accent | `on-accent` | `#1B1406` | `#1B1406` | text on amber buttons |
| Scrim | `scrim` | `rgba(26,31,51,.82)` | same | info panels over photos |

Contrast has been checked: `muted` on `bg` and on `surface` is above 6:1 in Night, and `on-accent` on amber is about 8.6:1. Don't use `muted` for text below 13px.

### 2.2 Colour: label palette

Each label colour has three forms: a **solid** (pill backgrounds with dark text), a **tint** (the solid at 16–18% alpha, used as a background behind light text) and a **soft text** colour (for text on a tint in Night). In Daybreak, use the **deep** text value on the tint.

| Name | Solid | Dark text on solid | Soft text (Night, on tint) | Deep text (Daybreak, on tint) |
| --- | --- | --- | --- | --- |
| sky | `#79B8F4` | `#0F1E33` | `#A3CDF7` | `#2468B0` |
| teal | `#5CCAB8` | `#0E2A26` | `#8FDDD0` | `#1F7F72` |
| violet | `#B39BF5` | `#1E1438` | `#C9B8FA` | `#6B4FC8` |
| coral | `#F28B7A` | `#3A120B` | `#F7AA9D` | `#B4483A` |
| amber | `#F4A85C` | `#1B1406` | `#F8C48F` | `#9A5A14` |
| lime | `#BFDB7A` | `#1F2A0A` | `#D2E7A0` | `#5E7A1E` |
| blossom | `#F08DBD` | `#3A0F24` | `#F5B0D2` | `#B0386F` |

**Where the label colours go** (keep these fixed, so colours carry meaning):

- **Categories / vibes:** beaches and islands → sky; mountains, hiking and nature → teal; cities, culture and history → violet; food and markets → coral; road trips and budget → amber; off the grid and adventure → lime; weekend escapes and romance → blossom.
- **Itinerary days:** cycle `sky → teal → violet → coral → blossom → lime → amber` by day index. Use the same colour for the day pill, the day's map pins and the day filter chip.
- **People:** likes, follow buttons and the user's own avatar ring use **blossom**. This carries over the July rule: pink is for people and passions, never for machinery.
- **Avatars without a photo:** initials on a solid label colour picked by a stable hash of the user id. Use the dark text value from the table above.
- **Destination tags in the feed:** a tint plus soft text, colour picked by hashing the destination name. Use the category colour instead when one is known.
- **Interest chips** (planner and profile): a selected chip shows its label colour (tint, a solid 1px border and soft text). An unselected chip uses a `line` border and `text-2`.

### 2.3 Typography

The fonts are kept with the app (`client/src/assets/fonts`, `@font-face` at the top of `index.css`; latin and latin-ext, variable weight), not loaded from Google, so the installed app has them offline (Dec 21).

| Style | Font | Size / line-height | Weight | Notes |
| --- | --- | --- | --- | --- |
| Display (landing h1) | Space Grotesk | 88px / 1.0, tracking -0.03em | 700 | ~56px under 640px |
| Page title (h1) | Space Grotesk | 40–44px / 1.1, tracking -0.02em | 700 | Planner, Feed, My trips |
| Section (h2) | Space Grotesk | 36px / 1.15 | 600 | "Trending destinations" |
| Card title (h3) | Space Grotesk | 19–24px / 1.25 | 600 | destination, day, trip titles |
| Body | Inter | 16px / 1.5 | 400 | |
| Lead | Inter | 18–20px / 1.5 | 400 | hero and page subtitles, max-width 44–46ch |
| Meta / small | Inter | 13–14px / 1.5 | 400–600 | timestamps, countries |
| Eyebrow | Inter | 13px, uppercase, tracking 0.12–0.14em | 600 | "Plan with AI", "Next up" |

Tailwind: `fontFamily: { display: ['"Space Grotesk"', 'system-ui', 'sans-serif'], body: ['"Inter"', 'system-ui', 'sans-serif'] }`. The `display` key already exists, so remapping it in place converts every existing heading.

### 2.4 Spacing, radius, elevation

- **Spacing:** 8-pt scale (4, 8, 12, 16, 20, 24, 28, 32, 48, 56, 88, 96). Tailwind's default scale already matches.
- **Container:** `max-w-[1280px] mx-auto px-8` (px-4 or px-5 on phones).
- **Section rhythm:** 88–96px between landing sections. App pages use 28px gaps between blocks.
- **Radius:** pills `rounded-full`; inputs and buttons inside forms 14px; cards 20px; large feature cards and hero panels 24–32px; thumbnails 10–12px.
- **Elevation:** mostly borders, not shadows. Only floating elements (AI pill, popovers, the hero search bar) get `0 12px 32px rgba(0,0,0,.35)`.
- **Touch targets:** at least 44×44px, including icon-only buttons (theme toggle, ⋮ menus, carousel arrows, save).

### 2.5 Icons

No emoji in UI chrome. Use one stroke icon set: add `lucide-react` (stroke 2, 16–20px). Explore's category chips are the one place chips carry an icon: each is tinted in its category colour with a matching icon (decided Dec 13, 2026, over the dot style). Other filter chips keep the coloured 8px dot. Every icon-only button needs an `aria-label`.

## 3. Tailwind and CSS setup

Add semantic tokens next to the old scales. Migrate one page at a time, then delete the old `cream`, `forest`, `terracotta`, `ink` and `night` scales once nothing uses them.

```js
// tailwind.config.js (extend.colors)
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
colors: {
  bg: v('bg'), surface: v('surface'), raised: v('raised'),
  line: { DEFAULT: v('line'), soft: v('line-soft') },
  text: { DEFAULT: v('text'), 2: v('text-2'), muted: v('muted') },
  accent: { DEFAULT: v('accent'), on: v('on-accent') },
  sky: { DEFAULT: '#79B8F4', ink: '#0F1E33', soft: '#A3CDF7', deep: '#2468B0' },
  teal: { DEFAULT: '#5CCAB8', ink: '#0E2A26', soft: '#8FDDD0', deep: '#1F7F72' },
  violet: { DEFAULT: '#B39BF5', ink: '#1E1438', soft: '#C9B8FA', deep: '#6B4FC8' },
  coral: { DEFAULT: '#F28B7A', ink: '#3A120B', soft: '#F7AA9D', deep: '#B4483A' },
  amber: { DEFAULT: '#F4A85C', ink: '#1B1406', soft: '#F8C48F', deep: '#9A5A14' },
  lime: { DEFAULT: '#BFDB7A', ink: '#1F2A0A', soft: '#D2E7A0', deep: '#5E7A1E' },
  blossom: { DEFAULT: '#F08DBD', ink: '#3A0F24', soft: '#F5B0D2', deep: '#B0386F' },
}
```

Note: `coral` and `blossom` already exist as numbered scales. Rename the old ones (for example `coral-old`) or fold their few uses into the new keys during the migration.

```css
/* index.css @layer base — Night is the default, Daybreak is the light theme */
:root, .dark { color-scheme: dark;
  --bg: 26 31 51; --surface: 34 40 66; --raised: 42 49 80;
  --line: 54 62 94; --line-soft: 44 51 80;
  --text: 244 239 230; --text-2: 213 215 227; --muted: 180 184 204;
  --accent: 244 168 92; --on-accent: 27 20 6; }
.light { color-scheme: light;
  --bg: 238 231 219; --surface: 249 245 238; --raised: 228 220 206;
  --line: 214 205 189; --line-soft: 226 218 204;
  --text: 26 31 51; --text-2: 58 64 88; --muted: 85 91 115; }
```

Theme switching currently adds `.dark` to `<html>` and defaults to the system preference. Change the default to Night and toggle a `.light` class (`darkMode: ['class', '.dark']` can stay for any remaining `dark:` variants). Keep the pre-paint script in `index.html` so the theme doesn't flash. The storage key is already `nostosa:theme`; keep it.

**Label chips in both themes:** in Night, tint plus `text-{color}-soft`. In Daybreak, tint plus `text-{color}-deep`. A small `<Chip color="teal">` component should hide this switch from callers.

## 4. Components

Build these once in `client/src/components/ui/` and use them everywhere:

| Component | Spec |
| --- | --- |
| `Button` | Variants: **primary** (amber bg, `on-accent` text, 700 weight); **secondary** (transparent, 1px `line` border, `text`); **ghost** (no border, `text-2`); **light** (`#F4EFE6` bg with `bg`-coloured text; use on dark heroes and for selected pills). Sizes: md 44px, lg 52px. Use `rounded-full` standalone and 14px inside form bands. |
| `Chip` | `category` (Explore categories: tint + icon, solid label colour when selected; no colour = neutral "All trips"), `filter` (pill, 10×18 padding; selected = light, unselected = `surface` + `line` border + coloured dot), `tag` (tint + soft text, 13px 600), `label` (solid colour + dark text, 12–13px 700, used on photos and day pills). |
| `Card` | `surface` bg, 1px `line` border, 20px radius, overflow hidden. |
| `Field` / `Input` / `Textarea` | Label 13px 600 `text-2` above; input 52px tall, `bg` fill, `line` border, 14px radius, optional leading icon (destination uses a coral map pin). Placeholder `muted`. `Textarea` (Dec 18, 2026) has the same look, at least 120px tall, and can be dragged taller. |
| `Segmented` | 52px track (`bg` + `line` border, 4px padding). Selected segment is light, the rest are `text-2`. Used for "Travelling as". Segments use 6px side padding under 640px so four options fit at 375px. An option can carry a label `color`: selected, it shows that colour's tint with a solid border (Travelling as: Solo teal, Couple blossom, Friends violet, Family coral). |
| `Tabs` | Two styles: **underline** (planner views: active = `text` + 2px amber bottom border) and **pill** (profile, My trips, feed filters: active = light pill). Use `role="tablist"` and `aria-selected`. The underline row's baseline is an inset shadow (a border plus the tabs' 1px overlap made a stray scrollbar), and it scrolls sideways with no scrollbar. |
| `Select` | *Added Dec 14, 2026.* A themed dropdown in place of the native `<select>`, whose menu looked like the device. Same props as a native select (`<option>` children, `value`/`defaultValue`, `onChange` gets `{ target: { value, name } }`). The field looks like `Input`; the menu is a `surface` panel with the float shadow, 44px options, `raised` highlight and an amber check on the chosen one. Keyboard: Enter/Space/arrows open, arrows/Home/End move, typing jumps, Escape closes (WAI-ARIA select-only combobox). |
| `DatePicker` | *Added Dec 14, 2026.* A field-like button (calendar icon) that opens a themed calendar popover instead of the native date input, which overflowed its column on phones. `value`/`onChange` use "YYYY-MM-DD" ("" for none); days before `min` are greyed. Month arrows, 44px days, today ringed in amber, the chosen day filled amber, Clear and Today below. Keeps itself 16px inside the screen edges. *Dec 21, 2026:* the calendar floats (`position: fixed`) under the field, or above it when there is more room there, and follows the field as things scroll, so it never stretches a popup or card it sits in. Keyboard: arrows (day/week), Page Up/Down (month), Home/End (week), Enter, Escape. Weeks start on the visitor's locale day. |
| Google sign-in | Google draws the button and allows only its own looks, so `GoogleSignInButton` follows the theme with the closest official one: the dark button in Night, the white outline in Daybreak, redrawn when the theme changes. |
| `ScrollRow` | One line of chips that scrolls sideways with no scrollbar. When there's more, the end fades (`fade` = the background it sits on) and a 44px round arrow (`bg-text text-bg`) glides it by 70% of its width. Used for the map's day chips. |
| `Avatar` | Photo or initials on a hashed label colour. Sizes 30 / 40 / 44 / 120. The current user's avatar in the navbar gets a blossom ring on their own profile page. |
| `Navbar` | **Public** (Explore, auth pages): transparent over the hero, white text, wordmark left, 4 links centre (Explore · Plan a trip · Community · My trips), "Log in" plus a white "Sign up" pill on the right. **App** (logged in): solid `bg` with a `line-soft` bottom border, same links (active link = `text` + 2px amber underline), then the theme toggle (44px circle) and the avatar link. No more than 4 primary links. Settings lives under the avatar or profile. |
| `DestinationCard` | 4:5 photo tile (`SmartImage`), 16px radius, small solid **label** chip top-left (category colour + icon), and the name (h3, white) with the country on a soft black gradient at the bottom. On hover or keyboard focus the name and country lift and the one-line hook (AI picks: their top two highlights) slides open beneath them. (Changed Dec 13, 2026 from tall 3:4 cards with an info panel, which took too much space.) `DestinationRail` puts tiles in one sideways-scrolling row with no visible scrollbar and a fade into the page background at each scrollable end with a solid 48px arrow button (`bg-text` / `text-bg`) on it. |
| `PostCard` | *As built Dec 15, 2026.* Header: avatar 44, name, time, place tag, ⋮ menu (owner: edit, archive, delete). Then the caption, the photos, the attached trip and an actions row: Like (blossom when liked) · Comment · Share · Save (sky when saved, pushed right). The photo, caption and comment button open the post large in `PostDialog`, which is where comments live. *Dec 17, 2026:* the popup is cut to the shape of the photo that was opened (the side column is 390px; below 900px it stacks), so nothing needs padding. Other photos in the post fill the frame when that trims less than a quarter of them, and are shown whole otherwise. A post without photos gets its words large on a label colour. The owner menu is in the popup too. *Dec 18, 2026:* the author can give a post's box one of the seven label colours (Colour in the composer and the edit form, which preview it): an 18% tint over `surface` with a 50% border. Photo posts tint the card and the popup's side column; posts of only words use the colour for their tile and popup as well. |
| `Dialog`, `ConfirmDialog` | *Added Dec 15, 2026.* A themed popup: centred on larger screens, a bottom sheet on phones. Escape, the backdrop and the X close it; focus stays inside and returns afterwards. `ConfirmDialog` asks before something that can't be undone (coral confirm button). |
| `PhotoCarousel` | *Added Dec 15, 2026.* One photo at a time: swipe on touch, arrows on hover, a 1/3 count and dots. Photos zoom slightly on hover in the feed. In the open post the whole photo shows over a blurred copy of itself. |
| `TripPreview` | *Added Dec 15, 2026.* A trip drawn like a link preview (photo, "Trip plan", title, days and dates), opening `/t/:shareId`. |
| `DayCard` | Coloured **label** day pill + h3 theme, then activity rows: time (52px column, muted) · 72×56 thumbnail · title 600 + one-line description (muted). Collapsed days are full-width buttons with a chevron. *As built (Dec 14, 2026):* `components/itinerary/DayCard.jsx`. The header button has `aria-expanded` and shows "N stops" when collapsed; rows are 64/56px columns on phones, 76/72px from 640px, descriptions clamp to 3 lines. Its siblings in `components/itinerary/`: `ItineraryHero` (photo + scrim panel, title, date chip, choice chips, summary), `ItineraryTimeline` (one line, a dot per day in its day colour), `TravelTips` (coloured bullets) and `AIPill`. Trip detail reuses all of them. |
| `AIPill` | Floating bottom-right: light pill, violet sparkle icon, "Refine with AI" (before generation: "Ask the AI"). It opens the existing `PlannerChat` popup. The pill is `bg-text text-bg`, so it's light on Night and dark on Daybreak. |
| `Footer` | Wordmark, links (About · Contact · Privacy), "Made for wanderers." 1px `line` top border. |

## 5. Hero imagery

### 5.1 The Explore hero: photo with a twilight tint

Decided Dec 11, 2026, after comparing it side by side with the illustrated hero: Explore keeps a **real photo** (the rotating `HERO_PHOTOS` from `utils/copy.js`, with the `HERO_FALLBACK` on error). Three layers make it fit Night Departure:

1. **Twilight tint** over the photo: `bg-gradient-to-b from-[#211C45]/65 via-[#4A3A78]/25 to-[#C46E78]/20` (the dusk palette's indigo at the top, easing to a faint peach). Keep it light: the photo should keep its own colour, with only a dusky cast.
2. **Fade into the page:** a 160px gradient at the bottom, `from-transparent to-bg`, so the photo melts into the ground colour in both themes.
3. **The Public navbar** floats over the photo (white text). The section is `min-h-[100svh]` with top padding for the navbar, and anything sticky below it sticks at `top-0`, because the Public navbar scrolls away.

The photo stays dark in both themes, so hero text is always white. The h1 keeps a small drop shadow, and the lead line gets `[text-shadow:0_1px_12px_rgba(0,0,0,0.55)]` so it stays legible over bright photos.

### 5.2 The dusk illustration

Not used on Explore. Use it on the left panel of Login and Signup, in empty states, and where the Profile globe can't load. It's built as the `DuskScene` component in `components/ui/DuskScene.jsx` (`aria-hidden`, absolutely positioned behind the content). The last path is filled with the page ground colour, `rgb(var(--bg))`, so the scene melts into the page in both themes.

```jsx
<svg aria-hidden="true" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#211C45"/><stop offset=".45" stopColor="#4A3A78"/>
    <stop offset=".72" stopColor="#C46E78"/><stop offset=".9" stopColor="#F2A86A"/></linearGradient></defs>
  <rect width="1440" height="760" fill="url(#sky)"/>
  {/* stars: ~10 circles r 1–1.6, fill #FFF6E6, opacity .8, scattered in the top 230px */}
  <circle cx="1060" cy="560" r="96" fill="#FFD08A" opacity=".9"/>
  <path d="M-20 300 C 300 140, 700 160, 1000 260 S 1380 330, 1470 250" fill="none" stroke="#FFE7C2" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" opacity=".7"/>
  <path d="M1000 252 l18 6 -18 6 4 -6z" fill="#FFE7C2"/>
  <path d="M0 600 L180 470 L300 540 L460 410 L620 560 L760 470 L900 580 L1060 460 L1220 560 L1340 480 L1440 540 L1440 760 L0 760Z" fill="#6A4C86"/>
  <path d="M0 650 L140 580 L320 640 L520 540 L700 640 L880 570 L1080 650 L1260 580 L1440 640 L1440 760 L0 760Z" fill="#3E3466"/>
  <path d="M0 700 C 240 660, 480 720, 720 690 S 1200 660, 1440 700 L1440 760 L0 760Z" fill="#1A1F33"/>
</svg>
```

Optional later touches: a slow drift on the stars, or the plane moving along the path. Respect `prefers-reduced-motion`.

## 6. Pages

Every page uses the App navbar (Explore uses the Public one), the 1280px container and the Footer on public pages. Every page must work at 375px wide: rails stack, chip rows wrap, and the hero search becomes a stacked card.

### 6.1 Explore (`/`, `ExplorePage.jsx`)

1. **Hero** (fills the viewport, `min-h-[100svh]`): the tinted photo from §5.1 behind, with the Public navbar over it. In the centre: an eyebrow pill ("Your AI travel co-pilot" with an amber dot, on a translucent `bg` backdrop), the display h1 (keep the rotating copy from `utils/copy.js`, shortened to ≤ 4 words so it fits on one line), a lead line, then the **search bar**: a 900px max-width, translucent `bg` (`.82`) panel with backdrop blur, 28px radius and three fields (Where = `DestinationInput`, Days, Budget) plus an amber "Plan trip" button with a search icon. Submitting deep-links to `/planner?…` exactly like today.
2. **Trending destinations:** h2, subline, a "See all destinations →" link (jumps to the featured grid), then the AI picks in a `DestinationRail`: one row, 5 tiles visible on desktop (4 at md, 3 at sm, about 2⅓ on phones so the cut-off tile hints at more). Fed by `/api/explore/trending`. Clicking a tile fills the hero's Where field.
3. **Plan with AI** feature card: a `surface` card, 32px radius, 56px padding. Left: teal eyebrow, h2 "A whole trip, drafted before your coffee cools.", lead, 3 checklist rows with coloured icon tiles, and the amber "Try the planner" button. Right: a static sample itinerary card (Reykjavík · 4 days, day blocks with coloured left borders, two chat bubbles). It's a picture of the product, not live data.
4. **Featured destinations** ("Find your kind of trip"), the curated 20. *As built (Dec 13, 2026):* the chips sit with the grid they filter rather than directly under the hero. The grid is 5 tiles across on desktop (4 / 3 / 2 below).
   - **Category chips** (`Chip variant="category"`, from `client/src/utils/categories.js`): All trips · Summits (teal, mountain) · Coastlines (sky, waves) · Old Towns (violet, landmark) · Wildlands (lime, paw) · Feasts (coral, fork and knife) · Countryside (amber, grapes). Each destination has `categories: [...]` (1–2 keys, the first is its label chip) and a one-line `hook` in `server/data/destinations.js`; `GET /api/explore?category=` filters. The AI trending prompt also returns one `category`; older cached picks fall back from `vibe`.
   - **Continent and budget selects** on the right ("Anywhere", "Any budget": Affordable / Mid-range / Luxury). Icons hide under 640px so the labels fit.
   - The chip row scrolls sideways on phones and wraps from 640px. A "Photo credits" disclosure under the grid credits the Wikimedia Commons photos.
5. **Fresh from the community:** for logged-in users, the 3 latest posts as compact cards (photo 16:10, avatar, name, destination tag, caption clamped to 3 lines) and an "Open the feed →" link. Posts stay behind login (decided Dec 13, 2026), so logged-out visitors see a "Join Nostosa" / "Log in" teaser card instead (login goes to `?next=/feed`). This teaser replaces the old green CTA strip.
6. Footer.

### 6.2 Plan a trip (`/planner`, `TripPlannerPage.jsx`) and Trip detail (`/trips/:id`)

- Page header: h1 "Plan a trip" and a subtitle.
- **Form band** (Card, 24px padding). Row 1: Destination (coral pin icon, `DestinationInput`), Days, Start date, "Travelling as" segmented control (Solo / Couple / Friends / Family), and the amber "Generate trip" button with a sparkle icon. Row 2: Budget chips (Budget / Moderate / Luxury; the selected one is the amber tint) and Interest chips (multi-select, each in its own label colour when selected).
  - *As built (Dec 14, 2026):* the band is a `surface` box with Card styling but not the `Card` component, because `Card` clips overflow and would cut off the destination dropdown. Row 2 also has **Pace** chips (Relaxed / Balanced / Adventurous / Packed, selected = sky tint). Pace is the old `travelStyle`, kept because the AI prompt uses it. **Travelling as** is new: it is optional (clicking the selected option clears it) and is sent to the AI, saved on the trip (`travellers`: "" / solo / couple / friends / family) and passed to the refine chat. The choices and labels live in `client/src/utils/tripOptions.js`. On phones, Destination, Travelling as and the button take full rows, with Days and Start date sharing one row 2:3.
- **Result:** two columns, main (flex-grow) and aside (340px).
  - Main: an itinerary hero (destination photo plus a scrim panel with the h2 "5 days in Lisbon" and chips for dates, budget and style). Then underline Tabs (Itinerary · Timeline · Packing list), which reuse the existing Cards ↔ Timeline toggle and `PackingList`. Then `DayCard`s: Day 1–2 expanded, the rest collapsed.
  - Aside: Save trip (primary) plus Share (secondary), the **Map card** (`MapView`, with the day-filter chips in day colours and the "x of y places pinned" caption), the **Weather** card (`WeatherStrip`, 5 tiles), and **Travel tips** (coloured bullets).
  - *As built on the Planner (Dec 14, 2026):* no Share button there, because an unsaved plan has no link to share. The save card shows Save trip + My trips, then Open trip + My trips once saved, with a status line under them. Share comes with Trip detail. On phones the save card moves directly under the hero. The map is 300px tall. The hero chips and Save use the choices the plan was **generated** with, not whatever the form says now. A chat refinement marks the plan unsaved again.
  - *Follow-ups (Dec 14, 2026):*
    - **Destination dropdown:** real places with their region and country on a second line, so namesakes are clear (Hyderabad, Telangana vs Sindh). Mapbox first; the server's free Open-Meteo search (`GET /api/geo/suggest`) when there's no token or Mapbox fails. Merged with Wikipedia prefix search for lakes, deserts, mountains and local names (Lake Como, Sahara, Wien → Vienna); Wikipedia's top place leads unless the geocoder has an exact name match, and its entries show their short description as the second line. Picking a place skips the did-you-mean checks and sends its full name to the AI. A geocoder rather than the AI makes these suggestions: it's instant, free per keystroke and can't invent places; the AI still checks typed names at Generate.
    - **Tabs:** Itinerary · Timeline · Packing list · **Notes**. Notes are free text (5,000 characters), kept as a draft until the trip is saved, then saved on the trip (`Trip.notes`) and auto-saved after each pause in typing.
    - **Packing list:** "Add your own" has an item box and an optional **Section** box (suggests the existing headings). A matching heading, in any capitalisation, adds under it; a new name starts a section; empty goes to Miscellaneous. Saving the trip carries the Planner's ticks and own items over to it.
    - **Weather:** Open-Meteo (free, no key). A °C / °F switch in the card header, remembered in `nostosa:tempUnit`. With a start date inside the ~16-day forecast range, it shows the trip's own days ("Your trip days · 25 Dec – 29 Dec"); otherwise "Next 5 days from today", with a note when the trip is further out. Every tile shows weekday and date.
    - **Map:** the day chips sit in a `ScrollRow` with arrows. Without a Mapbox token the map says so instead of showing a blank, draggable canvas. Every day has a chip; a day with no pins has a disabled one and is named in the caption ("9 of 11 named places pinned (none for Day 1)"), and "Show which places aren't on the map" opens a list of them with their days. The dropdown keeps Mapbox's own ranking (only neighbourhood-level results move down), so Paris, France comes before Paris, Texas.
  - Empty state: a `DuskScene` banner over a `bg` panel (the last hill melts into it), "Your itinerary will appear here" and an "ask the AI" link. Loading: a spinner card, "Drafting your trip…".
- The did-you-mean panel, the discard-confirm modal and the date logic keep their behaviour. Only their styling changes to match the Card, Chip and Button specs.
- `AIPill` fixed bottom-right opens `PlannerChat`. Restyle the chat popup: `surface` panel, user bubbles `raised`, AI bubbles amber tint, quick replies as filter chips, and "Itinerary updated" as a teal tag. *As built:* the panel has a 24px radius and the float shadow, a violet sparkle in the header, and an amber round send button. Suggestions and quick replies look like filter chips but are plain buttons (they send a message; they aren't toggles). The discard dialog is a `surface` panel with ghost Cancel and primary Replace buttons, and Escape closes it.
- **Trip detail** reuses the same result layout with the trip's saved data. "Edit itinerary" swaps in `ItineraryEditor`, restyled with Field and Button.
  - *As built (Dec 14, 2026):* a "My trips" back link, then the Planner's two columns. The hero shows the trip's name, dates, a days chip and its choices (`tripChips` in `utils/tripOptions.js`). The actions card (top of the aside; under the hero on phones) has Edit itinerary (primary) and Share (secondary), then ghost Rename and Delete. Share opens `ShareCard` in place: a switch for "Anyone with the link can view", then the link with Copy link (and Send… where the browser has a share sheet). Delete asks in a `surface` dialog (Escape or Keep it cancels). Tabs: Itinerary · Timeline · Packing list · Notes; notes save to the trip after each pause in typing. The editor gives each day and each stop a header row with 44px move and remove buttons, fields underneath, so it fits at 375px; edits stay in a draft until Save changes in the fixed bar, which also opens the AI chat.
  - *Place info and walking routes (Dec 21, 2026):* each stop is checked against Wikipedia, Wikidata and OpenStreetMap (`GET /api/trips/:id/places`, or `/shared/:shareId/places`). Leaving information off is better than showing it wrong.
    - **Stop line** (`PlaceLine` in `components/itinerary/PlaceInfo.jsx`): one muted line under the stop, e.g. a teal check, then "Open 9:00 AM – 9:00 PM · Entry fee". It reads "Hours not confirmed" when hours are expected but unknown. On the planned date a closed place gets an amber chip instead.
    - **Before you go** (`BeforeYouGo`, above the days, owner only): "N things to check before you go". It lists each closed stop with its day, date and time and a ghost "Ask the AI to move it" button, which opens the chat with the request typed in. A footer reads "5 of 8 places checked".
    - **Place card** (`PlaceSheet`, layout A: it opens from a stop row, which becomes a button with a chevron). It has a photo with its credit, a "Day N · date · time" kicker, the place name and the activity, then trust: a **"Verified"** chip with the sources in small links under it ("Wikipedia · OpenStreetMap"), or "Partly checked". Then a short description with Read more; hours ("On your day", an amber box with the AI button when closed, and the whole week in a details list); entry fee, step-free access, website and address; and "Show on the map" and "Directions". The footer says when it was checked and has "Something wrong? Tell us".
    - **DayCard on phones**: two columns (56px, then the rest) with the time above the title. From `sm:` up the 76px time column comes back. The day header's subline shows the date, the stop count when collapsed, and the day's walking total. Between consecutive stops a leg row shows the walk ("12 min walk · 900 m"), or a car icon when the walk is over 45 minutes.
    - **Map**: the picked day draws its route line (dashed when it's only an estimate) and numbered pins in visiting order, with a caption "Day 2: 4 places in visiting order · 5.1 km on foot". A verified place's own point beats the pin search (`mergePins`).
  - **Shared page** (`/t/:shareId`, public, `SharedTripPage.jsx`): "Shared by" with the owner's avatar, the same hero, tabs without Notes, and an aside with a "Plan your own" card, the map, weather and tips. Map and weather load through `/api/trips/shared/:shareId/…`, which read the places and dates from the trip, so visitors needn't sign in. Turning sharing off (or deleting the trip) makes the link show "This trip isn't shared any more". Later, group trips will need per-person access; that is separate from this link.

### 6.3 Community feed (`/feed`, `FeedPage.jsx`)

Three columns (they stack on mobile; the side rails stay sticky on desktop):

- **Left rail (≈230px):** a mini profile card (avatar 48, name, home city, trip and follower counts), then the feed nav as a vertical list with coloured dots: Latest (amber), Trending (coral), Voyagers you follow (blossom), Saved (sky). The ids `latest` / `trending` / `following` stay the same; only the icons change. Below it, a full-width amber "Plan a trip" button.
- **Centre:** h1 "Stories from the road" (keep the rotating feed headline), subline, then the **composer** (avatar + pill input with the personalised prompt; Photo as a sky tint chip and Place as a coral tint chip, which open the file picker and the destination tag; amber "Post" button), then `PostCard`s.
- **Right rail (≈280px):** "Trending this week" (rank tiles 1–4 in tint colours plus name and country), a **Travel tip of the day** card (violet-tinted surface `#2E2A55` with border `#463F7A`, amber eyebrow), and "Voyagers to follow" (avatar, name, one-line interest, blossom-outline Follow button). That last block is new: suggest users with overlapping `travelInterests` whom you don't already follow.
- Keep the share-link scroll-and-highlight, the "end of the trail" footer, archive/edit/delete and likeable comments.

- *As built (Dec 15, 2026):* chosen from three clickable mockups (three columns, a photo gallery, a trail). The composer is always open: a text box that grows, then Photo, Place and Trip pills (36px pills in 44px targets) and Post. There is no Cancel; **Reset** appears once there's something to clear, with an Undo. Photo takes several files at once (Cloudinary) or a pasted link. Trip lists your saved trips, and says that attaching one turns on its public link. Saved is a feed tab now. The right column shows from 1280px; below that, "Voyagers to follow" sits between posts. "Trending this week" uses Explore's weekly picks, falling back to the curated list, and opens the Planner.

### 6.4 Profile (`/profile/:userId`, `UserProfilePage.jsx`), as built

Parts are in `components/profile/`.

- **Hero** (`ProfileGlobe` with `ProfileIntro` inside it): the person and a whole, slowly turning globe as one scene, filling the first screen from 1024px. Below that the globe sits on top. No cards or boxes; the map's sky is the page ground, so it has no edge.
- **The person:** avatar (108px, 84px on phones), name, home and "Joined" (it said "Voyager since" until Dec 31), bio, interest chips (a check marks the ones you share), four coloured numbers (they open a tab or a list), Edit profile and Settings or Follow, the next trip (own profile only), then the **Dream passport**.
- **Dream passport:** a row of small ink stamps, one for every saved trip. A dated trip shows its month ("Apr 2026"), one without dates says "Someday". No trip has to have happened.
- **Globe:** photo pins for trips and posts, whole towns or regions only. Ring colours: past teal, coming up amber, someday violet, posts only sky. Controls: Spin (lands on one of the places in `spinPlaces.js`), Reset, Pause or Play, zoom. It waits while it's being used, then carries on. It starts still when the device asks for less motion, and Play overrides that.
- **Sky:** stars at night; a morning sky with clouds, birds and coloured specks in Daybreak (`DaySky`).
- **Place card:** photo, trip, dates, and "Open trip", "Plan a trip here" or the posts from there. Fixed to the bottom of the screen on phones.
- **Pill tabs:** Posts · Trips · Saved · Archived (the last two are owner only), kept in `?tab=`.
- **Posts:** square tiles, 2 to 4 across, with the place, and likes and comments on hover. Posts without a photo show their words on a label colour. A tile opens the same popup as the Feed, with the owner's menu.
- **Trips:** 4:3 photo tiles. Your own have a "show on profile" switch, off by default.

### 6.5 My trips (`/trips`, `SavedTripsPage.jsx`), as built

Parts are in `components/trips/`.

- **Header:** h1 "My trips", a line of numbers ("8 trips · 6 countries · 54 days planned") and an amber "Plan a new trip" button.
- **Next up** (`NextUp`): the trip under way, else the next one. The photo carries one big number (64px, 88px from 640px): "Day 2 of 4" or "23 days". Before the trip: packing progress, days planned, places to see and the forecast (or the day it arrives). During it: today's plan and today's weather. "Then …, in N days" links the trip after.
- **Controls:** pill tabs **Upcoming · Past · Someday · All** with counts (the row scrolls sideways on phones), search on title and place, a sort (soonest, recently saved, A to Z) and a Grid / Year switch. Tab and view are kept in `?tab=` and `?view=`.
- **Cards** (`TripCard`): photo 16:10 with a label chip for who's going (Solo teal · Couple blossom · Friends violet · Family coral) and one for time (Day N of M teal, In N days amber, Someday violet); an eye when it's on the profile. The last line fits the moment: packing before, **Pick dates** for someday, and **Post a photo** plus **Plan it again** on every past trip. The ⋮ menu (`TripMenu`) has Edit itinerary, Duplicate, Pick dates, Copy share link, Show on profile and Delete; it opens upwards or to the right when there's no room.
- **Delete** asks first, then hides the trip with Undo for 6 seconds before it's really deleted (leaving the page sends it at once). The message is a `raised` card with an icon (coral bin, coral alert, teal check), an amber Undo button and a bar that runs down over the 6 seconds.
- **Year view** (`YearStrip`): twelve months from three back, each trip a short bar with its name, clashes on separate rows, someday trips as chips that ask for dates. A one-line list follows.
- **Empty state:** a `DuskScene`, "No trips yet", Plan your first trip and Find somewhere.

### 6.6 Other pages, as built (Dec 18, 2026)

**Login and Signup** share `AuthLayout` (`components/AuthLayout.jsx`). From 1024px the left half is a `DuskScene` panel (`flight={false}` so the dotted path doesn't cross the heading, `ground={false}` so it stays purple to the bottom) with the wordmark, a 40px heading and a line of text (Signup adds three teal-check points). Below 1024px the panel shrinks to a 160px dusk band above the form. The form column: 32–36px heading, Field and Input, a `PasswordInput` with a 44px Show/Hide button, a coral `FormError` box (`role=alert`), a 52px primary button, the Google button with its "or" line, the switch link (keeps `?next=`) and "Back to Explore". Signup's password rules are a two-column checklist with teal checks.

*Added Dec 21, 2026:* **Forgot password** (`/forgot-password`): one email field, then a "Check your email" state with a teal box. The login page links to it under the password field and passes the email typed so far. **Reset password** (`/reset-password#token=…`): new password with the rules checklist (`PasswordRules` in AuthLayout), then confirm. "Save and log in" goes to My trips. An expired link shows the error plus "Get a new link". **Google callback** (`/auth/google`): "Signing you in" with a spinner, or "Sign-in didn't work" with the reason and "Back to log in".

**Settings, Contact and Privacy** use the App navbar and one 720px column of Cards.
- Settings: an account card (avatar, name, email, "Your profile"); **Preferences** (Theme Night/Daybreak, Temperature °C/°F, Profile globe Auto/Turns/Still, all saved in this browser under the existing keys); Change password; Change email; **Your data** ("Download my data", a JSON file); Log out; **Delete account** (a secondary button with coral text that opens `DeleteAccountDialog`: what goes, then the password, or for a Google-only account the email typed out; a coral "Delete everything" button and "Keep my account"; then a "Your account is deleted" state whose Done goes home). `useTheme` follows the `<html>` class, so the navbar toggle and Settings always agree.
- Contact: topic chips (Feedback, A bug, An idea, My data; the topic is sent with the message and changes the placeholder), name (optional), email, a `Textarea`, and a sent state. Formspree as before.
- Privacy: a jump list, then one Card per section. Updated Dec 18, 2026 for trip sharing, showing trips on a profile (off by default, dated trips only once they're over) and the current services (Open-Meteo, not OpenWeather).

404s still redirect to `/`.

## 7. Build order and done-checklist

1. **Foundation:** fonts, tokens (section 3), theme default and toggle, `ui/` components, Navbar, Footer, `DuskScene`. Check: `vite build` and `npm run lint` are clean, and both themes render.
2. Explore → 3. Planner and Trip detail → 4. Feed and PostCard → 5. Profile → 6. My trips → 7. Auth, Settings, Contact and Privacy → 8. Mobile audit at 375 / 768 / 1280px.

For each page, it's done when:
- no emoji or old palette classes remain on the page;
- every interactive element is a real `<button>` / `<a>` / `<input>` with a label, and icon-only controls have an `aria-label`;
- text contrast meets 4.5:1, with no `muted` text below 13px;
- it works at 375px with no horizontal scroll;
- existing behaviour is unchanged (deep links, `?next=`, optimistic likes, archive, did-you-mean, discard modal);
- you've checked it in both Night and Daybreak.
