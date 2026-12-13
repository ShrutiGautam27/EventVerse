# EventVerse

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2-764ABC?logo=redux&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-7-CA4245?logo=reactrouter&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-map-199900?logo=leaflet&logoColor=white)
![Vitest](https://img.shields.io/badge/tests-119_passing-6E9F18?logo=vitest&logoColor=white)

**Discover, book and host events across Chandigarh, Panchkula and Mohali, all in one place.**

EventVerse is a React single-page app for district events. Visitors can search events, check the weather for the event day, find venues on a live map and book seats. Each booking gives a digital pass with a real, scannable QR code. Organizers can publish their own events, see bookings and revenue, and check guests in at the gate by scanning those QR codes.

**Live demo:** [event-verse-one.vercel.app](https://event-verse-one.vercel.app) (one-click demo account on the login page)

![Home page](docs/screenshots/home.jpg)

---

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Demo walkthrough](#demo-walkthrough)
- [Folder structure](#folder-structure)
- [Architecture](#architecture)
- [Rubric mapping](#rubric-mapping)
- [Testing](#testing)
- [Accessibility](#accessibility)
- [Performance](#performance)
- [Deploy](#deploy)
- [Known limitations](#known-limitations)

---

## Screenshots

| Discover | Event details |
|---|---|
| ![Discover page with filters](docs/screenshots/discover.jpg) | ![Event page with countdown](docs/screenshots/event-details.jpg) |

| Digital pass with QR code | Check-in at the gate |
|---|---|
| ![Ticket with scannable QR code](docs/screenshots/ticket-qr.jpg) | ![Check-in page showing an already-used pass](docs/screenshots/checkin.jpg) |

| Organizer analytics | My dashboard |
|---|---|
| ![Organizer analytics with bar chart](docs/screenshots/organizer-analytics.jpg) | ![User dashboard](docs/screenshots/dashboard.jpg) |

| Tricity map | Dark mode |
|---|---|
| ![Interactive map](docs/screenshots/map.jpg) | ![Discover in dark mode](docs/screenshots/dark-mode.jpg) |

| Mobile: Discover | Mobile: pass |
|---|---|
| <img src="docs/screenshots/mobile-discover.jpg" alt="Discover on a phone" width="260"> | <img src="docs/screenshots/mobile-ticket.jpg" alt="Pass on a phone" width="260"> |

---

## Features

### For visitors
- **Discover:** search with a debounced box, filters for category, location and price, sorting, pagination, and an empty state. Past events are hidden automatically.
- **Event page:** a live countdown, the weather forecast for that day and place, **Add to calendar** (`.ics` file) and **Share**.
- **Calendar:** a month view showing events and the daily forecast (Open-Meteo, up to 16 days ahead).
- **Map:** an interactive Leaflet map of the Tricity.
  - Colour-coded pins per category, with category chips and a "Next 7 / 30 days" filter.
  - **Near me:** sorts events by distance from you.
  - Light, Dark and Satellite styles (Auto follows the theme).
  - Fit-all and full-screen buttons.
  - Click an event in the list and the map flies to it and opens a popup with its photo and price.
  - A **Directions** link opens Google Maps.
- **Quick search:** press `Ctrl/⌘ + K` to jump to any event or page from the keyboard (on Discover, `/` focuses the search box).
- **Eve:** a chat helper that answers common questions and links to events.
- **Dark mode:** remembered between visits, and applied before the first paint so the page never flashes white.

### Booking and passes
- **Seat picker:** at most 6 seats, and the total price updates live.
  - **Seats already on someone's pass are shown as sold** and can't be booked twice. A legend shows how many are sold.
  - The booking is checked again at checkout, in case someone took the seat meanwhile.
- **Validated form:** booking only goes ahead once the details pass validation.
- **Real pass IDs**, for example `EV-7K3M-9QX2-T`:
  - **Random and unique:** 8 characters from `crypto.getRandomValues`, about 1.1 trillion possibilities, checked against existing passes.
  - **Hard to mistype:** look-alike letters (I, L, O, U) are never used.
  - **Self-checking:** the last character is a check symbol (Crockford mod-37), so any single wrong character or swapped pair is rejected at once.
- **Signed QR code:** the QR holds the pass ID, the event, the seats and a signature. If someone edits the QR, the scanner says it was tampered with. You can print the pass.
- **My Passes dashboard:** view, edit and cancel passes, the wishlist, recently viewed events, and totals for seats and money spent. Each account sees **only its own passes**.

### For organizers (new in v3)
- **Organizer mode** (`/organizer`, login required): create, edit and delete your own events.
  - Every field is validated: no past dates, an https image link, a 20–500 character description, and so on.
  - Your events show up straight away on Discover, the Calendar, the Map and the Home page, and are saved in localStorage.
- **Analytics:** events, bookings, seats sold, revenue and top category, plus a "seats sold per event" bar chart built in plain CSS.
- **Guest list:** every pass for your events, with seats, pass ID and check-in time. You can filter it by event and **download it as CSV** for Excel or Google Sheets.
- **Check-in** (`/checkin`, login required):
  - Scan a pass QR with the camera, or type the pass ID. Scanning works in every modern browser: it uses the built-in `BarcodeDetector` where there is one (Android, Mac), and otherwise decodes camera frames with `jsQR` (Windows Chrome/Edge, Firefox, Safari).
  - **Gate mode:** choose which event you are checking in for. A pass for another event is refused.
  - Results: ✅ **Valid**, ⚠️ **Already checked in** (with the time), ❌ **Not a valid pass ID** (fails the check character), ⛔ **QR does not match the booking** (edited QR), 🚫 **Different event**, ❌ **Not found**.
  - A live "2/3 checked in" counter.
  - Typed IDs are forgiving: spaces, lower case, and `O` instead of `0` are all accepted.
  - The pass itself then shows "✔ Checked in".

### Quality
- Pages are code-split with `React.lazy` and show a loading screen while they load.
- An error boundary stops one broken page from taking down the whole app.
- Network calls retry, and you can retry them by hand.
- A toast appears after each action.
- A back-to-top button and a reading progress bar.

---

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19, plain CSS (custom properties, light and dark themes) |
| Build | Vite 8 |
| Routing | React Router 7 (`HashRouter`, protected routes) |
| State | Redux Toolkit + React-Redux, plus a `useStore()` hook so components stay simple. React Context handles auth, theme, toasts and UI. |
| Persistence | localStorage (validated on read; broken data falls back safely) |
| APIs | Open-Meteo (weather, no key), Ticketmaster Discovery through a serverless function (`api/events.js`) |
| Map | Leaflet + OpenStreetMap tiles |
| QR | `qrcode-generator` makes the pass QR (MIT, about 6 KB gzipped, pass page only). `jsQR` reads it from the camera (Apache-2.0, about 48 KB gzipped, loaded only when the camera starts). |
| Tests | Vitest + React Testing Library + jsdom; `jsqr` also decodes the QR inside tests |
| Lint | oxlint |
| Hosting | Vercel (`vercel.json` included) |

---

## Run it locally

Requires Node 18 or newer (tested with Node 24).

```bash
npm install
npm run dev          # opens on http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm test` | Run all 119 tests once |
| `npm run lint` | Lint `src/` (0 warnings) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

**Optional: live events.** Copy `.env.example` to `.env.local` and set `TICKETMASTER_API_KEY`. The key is only read by the serverless function, never by the browser, so it must **not** start with `VITE_`. Without a key the app shows its built-in demo events and a small notice.

---

## Demo walkthrough

1. On `/login`, click **Try the demo** (or type `demo@eventverse.in` / `demo1234`). The demo account already has:
   - 2 passes,
   - a wishlist,
   - a hosted event ("EventVerse Demo Night") with 3 guests, one of them already checked in.
   
   You can also create your own account; the demo never overwrites it.
2. **Discover** an event, open it, and look at the countdown, weather and Add to calendar.
3. **Book seats:** pick seats, fill in the form, and you get a pass with a QR code.
4. **Organizer:** click **Organizer** on the dashboard and publish an event. Then open Discover, the Calendar or the Map: it is there.
5. **Book your own event**, then open **Organizer → Analytics** to see bookings, seats, revenue and the bar chart.
6. **Check-in:** open `/checkin`, choose **EventVerse Demo Night** under "Checking in for", then:
   - Type `EV-DM0D-8HJW-0` (Ananya) → ✅ Valid.
   - Type it again → ⚠️ Already checked in.
   - Type `EV-DM0D-8HJW-1` (one character changed) → ❌ Not a valid pass ID.
   - Type `EV-DM0E-2NPZ-F` (the demo user's pass for another event) → 🚫 Different event.
   - Or scan any pass QR with the camera.
7. **Guest list:** open **Organizer → Guest list**, see who has arrived, and click **Download CSV**.
8. **Sold seats:** open an event you booked; your seats now show as taken.
9. Press `Ctrl + K` for quick search, switch to dark mode, and try the whole app with just the keyboard (`Tab`, `Enter`, `Esc`).

---

## Folder structure

```
eventverse-update/
├── api/
│   └── events.js            # Vercel serverless function: Ticketmaster → normalised events
├── docs/screenshots/        # images used in this README
├── public/                  # favicon, robots.txt
├── src/
│   ├── components/          # Navbar, EventCard, Ticket, QRCode, Modal, Tabs, CommandPalette, ChatBot …
│   ├── pages/               # Home, Discover, EventDetails, Register, TicketPage, Dashboard,
│   │                        # Calendar, Map, About, Auth, Organizer, CheckIn, NotFound
│   │   └── lazyPages.js     # React.lazy route chunks
│   ├── context/             # Auth, Theme, Toast, UI, Store (Redux adapter)
│   ├── store/               # Redux Toolkit slice + store with localStorage persistence
│   ├── services/            # useEventFeed: demo + live + organizer events merged
│   ├── hooks/               # useDebounce, usePagination, useCountdown, useEventWeather …
│   ├── utils/               # ticketCode (pass IDs + QR), password (PBKDF2 hashing), organizer (validation, analytics, guest list), demo, ics, weather …
│   ├── data/events.js       # 22 demo events + weather locations
│   ├── test/                # 7 test files, 119 tests
│   ├── style.css            # base design (light + dark)
│   └── additions.css        # v2/v3 components, focus styles, contrast fixes
├── index.html
├── vercel.json              # build, caching and security headers
└── vite.config.js           # Vite + Vitest config
```

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Pages and components] -->|useStore / useSelector| Store[(Redux store)]
    UI --> Ctx[Context: Auth, Theme, Toast, UI]
    Store <-->|subscribe + save| LS[(localStorage)]
    Ctx <--> LS
    Feed[useEventFeed] --> UI
    Demo[data/events.js] --> Feed
    Store -->|myEvents| Feed
    Weather[utils/weather.js] --> UI
    QR[QRCode + ticketCode] --> UI
  end
  Feed -->|GET /api/events| Fn[Vercel function api/events.js]
  Fn -->|key on server only| TM[Ticketmaster API]
  Weather --> OM[Open-Meteo API]
  UI --> OSM[OpenStreetMap tiles]
```

**How the data flows**

- **Redux slice** (`store/eventVerseSlice.js`) holds the wishlist, bookings, booking draft, organizer events (`myEvents`) and check-ins.
  - Every change is saved to localStorage under fixed keys.
  - Each key is validated when it is read back.
- **`useEventFeed`** merges three sources:
  - the demo events,
  - live Ticketmaster events (through the serverless function),
  - the organizer's own events.
  
  It then drops past events. Discover, the Calendar, the Map, Home and booking all use this one list, so a new organizer event appears everywhere at once.
- **Check-in** turns a scanned or typed code into a pass ID with `parseTicketCode`, then `verifyTicket` checks it against bookings and check-ins. The result is valid, already, or not found.

---

## Rubric mapping

| Criterion | Where to see it |
|---|---|
| **Components and props** | `src/components/*`: reusable `EventCard`, `Modal`, `Tabs`, `FormField`, `Ticket`, `QRCode`, `Pagination` |
| **Hooks** | Custom hooks in `src/hooks/` (`useDebounce`, `usePagination`, `useCountdown`, `useEventWeather`, `useLocalStorage`); `useMemo`/`useCallback`/`memo` where re-renders matter |
| **Routing** | `src/App.jsx`: 13 routes, dynamic `:id` params, protected routes (`ProtectedRoute`), 404 page, lazy-loaded chunks |
| **State management** | Redux Toolkit slice (`src/store/`) + Context for auth, theme, toasts and UI; `useStore()` adapter |
| **Forms and validation** | Register, Auth, Edit booking, **Organizer** (`utils/organizer.js → validateEvent`), Check-in (check-character validation of pass IDs); inline error messages linked with `aria-describedby` |
| **CRUD** | Bookings: create, read, edit, cancel. **Organizer events: create, read, update, delete.** Wishlist: add, remove |
| **Security** | Passwords are never stored: signup saves a salted **PBKDF2-SHA256** hash (100,000 iterations, Web Crypto API) and login compares hashes (`utils/password.js`) |
| **Persistence** | localStorage for user, wishlist, bookings, my events, check-ins, theme and recent views; validated on read |
| **API integration** | Open-Meteo weather (with cache and retry), Ticketmaster via serverless function, Leaflet/OSM map |
| **Data visualisation** | Organizer analytics: stat cards and CSS bar chart; calendar weather |
| **Original features** | Real pass IDs with check characters, signed QR passes, camera check-in with gate mode, guest list with CSV export, sold-seat tracking, organizer mode, one-click demo account, `.ics` export, quick search (Ctrl+K), live countdown |
| **UI/UX and responsive** | Light and dark themes, checked at 375 px (no sideways scroll on any page) and 1280 px; toasts, loaders, empty states |
| **Accessibility** | Lighthouse accessibility **100** on every page tested. See [Accessibility](#accessibility) |
| **Performance** | Code splitting, lazy images, non-blocking fonts, memoised cards, debounced search. See [Performance](#performance) |
| **Testing** | **119 automated tests** in 7 files, all passing. See [Testing](#testing) |
| **Code quality** | oxlint with 0 warnings; small utility modules with pure functions that are unit tested |
| **Deployment** | `vercel.json` + steps in [Deploy](#deploy) |
| **Documentation** | This README, with screenshots, architecture diagram, setup and demo script |

---

## Testing

```bash
npm test
```

**119 tests, 7 files, all passing.** Tests use Vitest, React Testing Library and jsdom. `fetch` is mocked, so tests never call real APIs, and every test runs on the same fixed "today" so results do not change as the sample event dates pass.

| File | Tests | Covers |
|---|---|---|
| `app.test.jsx` | 34 | Routing, auth, protected pages, filters, wishlist, seat booking → pass, calendar, weather states, chat, theme |
| `features.test.jsx` | 24 | Quick search, countdown, `.ics`, share, edit booking, price filter, error boundary, recent events |
| `additions.test.jsx` | 19 | Modal focus, tabs, pagination, debounce, retry, toasts, lazy loading |
| `v3.test.jsx` | 20 | Pass IDs: random, unique, check character catches typos and swaps; signed QR, tampered QR and wrong event detected; QR **decoded with jsQR**; organizer validation, CRUD and analytics; event shows in Discover, Calendar and Map; check-in valid / already / not found; skip link; focus returns after quick search |
| `v4.test.jsx` | 8 | Demo account (one click and typed), demo pass IDs, gate check-in (valid / wrong event / mistyped), guest list and CSV escaping, sold seats, each user sees only their own passes |
| `password.test.jsx` | 4 | Password hashing: salted hash only (no password stored), right and wrong password, new salt every time, damaged record, old plain-text account upgraded on login |
| `eventDates.test.js` | 10 | Date parsing and upcoming-event logic across time zones |

**Highlights**
- The booking test renders the pass, turns the QR `<svg>` into pixels and decodes it with `jsqr`. It checks the result equals `EVENTVERSE:<pass id>`.
- The organizer test publishes an event and finds it on Discover, the Calendar and the Map. It then books it, checks the analytics numbers, edits it, deletes it and checks it is gone everywhere.

---

## Accessibility

**Lighthouse accessibility score: 100** on Home, Discover, About, Map and Login (Lighthouse 12, mobile).

What was done:
- **Keyboard:**
  - Everything works with `Tab`, `Enter`, `Space` and `Esc`.
  - A **Skip to content** link is the first thing you can tab to.
  - Modals keep focus inside them and return focus when closed.
  - Quick search sends focus back to the button that opened it.
- **Visible focus:** a 3 px `:focus-visible` outline on every interactive element, in both themes.
- **Contrast (WCAG AA):**
  - Muted text darkened to `#63647a`.
  - A lighter purple (`--primary-text`) for purple text in dark mode.
  - Error red `#d13a40`, success green `#0f7a4d`.
  - The footer and About links were fixed after Lighthouse flagged them.
- **Labels and alt text:**
  - Every input has a `<label>`, and hints and errors are linked with `aria-describedby`.
  - Icon-only buttons have an `aria-label`.
  - Event images use the event title as alt text, and the QR code has `role="img"` plus a label.
  - Map pins are labelled.
- **Live regions:** toasts, the check-in result and loading states are announced to screen readers.
- **Reduced motion:** animations are turned off when the operating system asks for less motion.
- **Touch targets:** at least 24 px (the password eye button was enlarged).

Checklist used:

- [x] Can reach and use every control with the keyboard only
- [x] Focus is always visible and never lost after a dialog closes
- [x] Text contrast at least 4.5:1 (checked by Lighthouse/axe on light and dark)
- [x] All images have meaningful or empty alt text
- [x] All form fields have labels; errors are announced
- [x] Headings in order (h1 → h2 → h3) on the pages Lighthouse checked
- [x] Works on a 375 px wide phone without sideways scrolling (all main pages checked)
- [x] Respects `prefers-reduced-motion`

---

## Performance

Lighthouse 12 on the production build (`npm run build && npm run preview`):

| Page | Mode | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|---|
| Home | Desktop | **90** | 100 | 96 | 100 |
| Home | Mobile (slow 4G) | 76 | 100 | 96 | 100 |
| Discover | Desktop | 59 | 100 | 96 | 100 |
| Discover | Mobile (slow 4G) | 52 | 100 | 96 | 100 |

> **Best practices is 96 only locally.** `npm run preview` has no serverless function, so `/api/events` returns 404 in the console. On Vercel that call works.
>
> **Performance scores vary.** They move by ±15 between runs on the same laptop. Discover is the slowest page because it loads many large photos from Unsplash.

What was done:
- **Code splitting:**
  - Every page is a lazy chunk.
  - The QR library only loads on the pass page.
  - The main bundle is about 99 KB gzipped.
- **Fonts and icons don't block the first paint:** Google Fonts and Font Awesome load with the `media="print"` swap trick. This saved about 3.4 s on mobile in Lighthouse.
- **Images:**
  - Card images ask Unsplash for 640 px instead of 1000 px.
  - The first row loads eagerly with `fetchpriority="high"`, and the rest load lazily.
- **No layout shift:** `main` reserves the full screen height, so the footer no longer jumps when a lazy page arrives. CLS went from 0.21 to 0.001.
- **Less work while typing:**
  - Debounced search.
  - Memoised `EventCard`.
  - Weather responses cached for 15 minutes.
  - The event feed refreshes at most every 10 minutes.
- **Caching on Vercel:** files in `/assets/` are cached for a year (`immutable`, since their names include a hash).

---

## Deploy

The project is ready for **Vercel**. It was not deployed as part of this work.

1. Push the project to a GitHub repository (do **not** commit `.env.local`).
2. On [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository.
   - Vercel reads `vercel.json`, which sets: framework Vite, install `npm ci`, build `npm run build`, output `dist`.
   - The `api/events.js` function is detected automatically.
3. *(Optional, for live events)* Open **Settings → Environment Variables** and add `TICKETMASTER_API_KEY`. Get a free key from developer.ticketmaster.com. Then redeploy.
4. Open the URL Vercel gives you and paste it at the top of this README as the live demo link.

**What `vercel.json` adds**
- One-year immutable caching for hashed assets.
- `X-Content-Type-Options: nosniff`.
- A strict `Referrer-Policy`.
- `Permissions-Policy: camera=(self)`, so only EventVerse itself can use the camera (for check-in).

Routing uses `HashRouter` (`/#/events`), so no rewrite rules are needed.

**Other hosts.** Any static host (Netlify, GitHub Pages) can serve `dist/`. The live Ticketmaster feed needs a serverless function, though. Without it the app falls back to demo events.

---

## Known limitations

These are honest notes for reviewers. Most of them need a real backend.

- **Front-end login.** Your account lives in localStorage, one per browser. The password itself is never saved, only a salted PBKDF2 hash; accounts from older versions are upgraded to a hash on their next login. Because the check runs in the browser, this protects the password but is not server-grade auth: a real deployment checks the hash on a backend and uses sessions. The demo account (`demo@eventverse.in`) is built in.
- **Bookings and check-ins live in the browser.** A pass can only be checked in on the same browser that holds the booking.
- **The QR signature is checked in the browser.** It catches mistakes and edited QR codes, but anyone who reads the source could forge one. A real system would sign passes on a server with a secret key.
- **Camera scanning needs camera permission** and a secure page (`https://` or `localhost`). If permission is denied or there is no camera, the page says so and you type the pass ID instead.
- **Map pins are approximate.** Demo venues are placed near landmarks or city centres. Map tiles come from OpenStreetMap and Esri (satellite), which need no API key but do need internet.
- **"Eve" is rule-based**, not a language model.
- **Weather** comes from Open-Meteo's 16-day forecast; dates beyond that show "not available yet".
