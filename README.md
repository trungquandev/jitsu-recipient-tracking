# Jitsu · Recipient Tracking Page

A mobile-first tracking page for package recipients, with live driver updates over an unreliable
connection, a postal-code check before anything private is shown or changed, client branding,
an embeddable widget, and a mock API that behaves like a bad mobile network.

| What                           | Link                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| 🎬 **Video walkthrough**       | https://drive.google.com/file/d/1QPAZkgPtfP0izyHUKH-ebj4WSKVRutRd/view (phone screen)  |
| 🌐 **Live demo**               | https://jitsu-demo.trungquandev.com                                                    |
| 🧩 **Widget on a client page** | https://jitsu-widget.trungquandev.com/?app=https://jitsu-demo.trungquandev.com         |
| 💻 **Run it locally**          | `npm install && npm run dev`, then http://localhost:5173 ([Quick start](#quick-start)) |

### Try it in two minutes

The page is mobile-first: open the links on a phone, or in the browser's device mode. The live
demo runs the same mock API as local development, so expect real latency, about 10% of reads
failing and the live stream dropping every 30-60 s. That is on purpose.

1. **Live tracking:** [JT-1004].
   The driver moves on a fixed map, and the package is delivered about 3 minutes into the
   scenario, without a reload.
2. **Private proof of delivery:** [JT-1005].
   "View delivery photo", then postal code `94122` (try a wrong one first).
3. **Self-service:** [JT-1002] to change the delivery instructions or the day (postal code
   `94114`), and [JT-1006] after a failed attempt (`94118`).
4. **Client branding:** [JT-1003] (navy; the driver shows up about 20 s into the scenario),
   [JT-1001] (very light yellow) and [JT-1008] (broken branding falls back to Jitsu's look).
5. **Bad network:** go offline (DevTools, or airplane mode on a phone) and come back. The page
   says it is offline, then resyncs without missing or repeating an update.
6. **Theme and language:** the sun/moon toggle and the flag menu (or add `?lang=vi`).

[JT-1004]: https://jitsu-demo.trungquandev.com/track/JT-1004
[JT-1005]: https://jitsu-demo.trungquandev.com/track/JT-1005
[JT-1002]: https://jitsu-demo.trungquandev.com/track/JT-1002
[JT-1006]: https://jitsu-demo.trungquandev.com/track/JT-1006
[JT-1003]: https://jitsu-demo.trungquandev.com/track/JT-1003
[JT-1001]: https://jitsu-demo.trungquandev.com/track/JT-1001
[JT-1008]: https://jitsu-demo.trungquandev.com/track/JT-1008

Every code and postal code is listed under [Sample trackings](#sample-trackings). The scenarios
play out in real time and start over once the demo has been idle for a while, or right away with
`curl -X POST https://jitsu-demo.trungquandev.com/api/__mock/reset`.

| Live driver, fixed map                       | Client branding, driver not visible yet                     | Verification                                   | Proof of delivery                                  |
| -------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------- |
| ![](docs/screenshots/live-driver-mobile.png) | ![](docs/screenshots/branded-driver-not-visible-mobile.png) | ![](docs/screenshots/verify-dialog-mobile.png) | ![](docs/screenshots/proof-of-delivery-mobile.png) |

| Code suggestions while typing                       | Demo scenarios with status colours         | Dark mode (follows the system)                    |
| --------------------------------------------------- | ------------------------------------------ | ------------------------------------------------- |
| ![](docs/screenshots/lookup-suggestions-mobile.png) | ![](docs/screenshots/demo-list-mobile.png) | ![](docs/screenshots/live-driver-dark-mobile.png) |

---

## Contents

- [Quick start](#quick-start)
- [What is implemented](#what-is-implemented)
- [Architecture](#architecture)
- [Key decisions](#key-decisions)
  - [Live updates and reconnection](#live-updates-and-reconnection-no-gaps-no-duplicates)
  - [One protected-action flow](#one-protected-action-flow)
  - [Privacy](#privacy-the-proof-of-delivery-is-not-on-the-page-in-any-way)
  - [Business rules in one place](#business-rules-in-one-place)
  - [Dates and time zones](#dates-and-time-zones)
  - [The fixed map](#the-fixed-map)
  - [Branding](#branding)
  - [Retries: reads vs writes](#retries-reads-vs-writes)
  - [The mock API](#the-mock-api)
  - [The embeddable widget](#the-embeddable-widget)
  - [Light and dark theme](#light-and-dark-theme)
  - [Start page: demo scenarios and code suggestions](#start-page-demo-scenarios-and-code-suggestions)
  - [Accessibility](#accessibility)
  - [Performance on weak networks](#performance-on-weak-networks)
- [What is shared between features and the widget](#what-is-shared-between-features-and-the-widget)
- [Assumptions](#assumptions)
- [Testing](#testing)
- [Production notes and next steps](#production-notes-and-next-steps)

---

## Quick start

**Prerequisites:** Node.js 20.19+ or 22.12+ (developed on 24, see `.nvmrc`) and npm.

```bash
npm install
npm run dev
```

This starts three processes:

| What                                    | URL                                                                 |
| --------------------------------------- | ------------------------------------------------------------------- |
| Tracking app (Vite)                     | http://localhost:5173                                               |
| Mock API (Node + Hono)                  | http://localhost:8787 (the app reaches it through the `/api` proxy) |
| Widget demo host page (separate origin) | http://localhost:5500                                               |

Open http://localhost:5173 and pick a sample tracking, or open e.g. http://localhost:5173/track/JT-1004 directly.

### Sample trackings

The postal code is what the verification dialog asks for.

| Code    | Scenario                                                            | Branding                      | Postal code |
| ------- | ------------------------------------------------------------------- | ----------------------------- | ----------- |
| JT-1001 | Label created                                                       | Northwind (very light yellow) | 94103       |
| JT-1002 | At warehouse                                                        | Jitsu default                 | 94114       |
| JT-1003 | Out for delivery, driver **not yet visible** (appears after ~20 s)  | Atlas Home (very dark navy)   | 94110       |
| JT-1004 | Out for delivery, driver **visible**, delivered after ~3 min        | Jitsu default                 | 94107       |
| JT-1005 | Delivered, with photo                                               | Kestrel (mid orange)          | 94122       |
| JT-1006 | Failed attempt, 1 reschedule left                                   | Jitsu default                 | 94118       |
| JT-1007 | At warehouse, reschedule limit reached                              | Maple & Co.                   | 94123       |
| JT-1008 | Broken branding: malformed colour, missing logo                     | (falls back)                  | 94102       |
| JT-1009 | At warehouse, **leaves for delivery ~45 s after the server starts** | Jitsu default                 | 94117       |

The simulation runs from server start. `POST http://localhost:8787/__mock/reset` restarts every
scenario; `POST http://localhost:8787/__mock/drop-streams` cuts every open stream immediately.

### Other scripts

| Script                                 | Purpose                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm run dev:demo`                     | Same as `dev`, with a 60 s token lifetime and 15-25 s stream drops, to show expiry and recovery in a short video |
| `npm test`                             | All unit and component tests (Vitest), app and mock server                                                       |
| `npm run check`                        | Typecheck + lint + format check + tests (what CI runs, plus the build)                                           |
| `npm run build` / `npm run preview`    | Production build / serve it (the preview server also proxies `/api` to the mock)                                 |
| `npm run cf:dev` / `npm run cf:deploy` | Run / deploy the Cloudflare version (see below)                                                                  |

Handy for demos: `?lang=vi` switches to Vietnamese, `?tz=America/New_York` overrides the
recipient's time zone.

### Deploying to Cloudflare

`npm run cf:deploy` builds the app and deploys one Worker (`wrangler.jsonc`) that serves the
frontend as static assets and runs the mock API in a single Durable Object
(`mock-server/src/worker.ts`). The mock is stateful (store, simulator timer, open SSE streams),
which plain Worker isolates are not, so one Durable Object instance holds all of it; the Hono app
itself is unchanged. Page and API share one origin, so the frontend config stays `/api`.
`npm run cf:dev` runs the same thing locally. Requires a Cloudflare account (free plan is
enough) and `npx wrangler login` once.

### Pointing at the real backend

Only configuration changes. Set `VITE_API_BASE_URL` (see `.env.example`), e.g.
`VITE_API_BASE_URL=https://api.jitsu.example`. No component knows whether it talks to the mock.

---

## What is implemented

**Core:** lookup with local format validation, shareable `/track/:code` URLs (lower case is
redirected to the canonical URL), loading / not found / server error states with retry, plain
language headline, progress across statuses including `FAILED_ATTEMPT`, timeline in the
recipient's zone, fixed map centred on the destination, verification + proof of delivery, live
updates with reconnection, mobile-first layout (360 px up to desktop).

**Stretch:** preferences form with validation and a character counter, reschedule flow, a single
protected-action flow for all three actions, locked actions explained in plain words, live driver
on the same map with automatic zoom, runtime branding with readable text and no leaking between
trackings, keyboard and screen reader support with announcements.

**Extra credit:** embeddable widget (`<script>` + iframe) with a hostile demo host page,
Vietnamese localisation including date/time formats, measured performance work, the stream
pauses while the tab is hidden, and tests for permissions, time zones and reconnection.

**Polish:** light/dark theme following the system with a sun/moon toggle, a language menu with
flags, a back link on tracking pages, tracking code suggestions while typing (demo data), and
colour-coded demo scenarios on the start page.

---

## Architecture

```
src/
  api/          wire contract, fetch wrapper, DTO ⇄ domain mappers, SSE transport
  domain/       pure business logic: policy, headline selection, dates, branding, codes
  data/         TanStack Query setup, stream sync, reconcile rules, stores, data hooks
  features/     UI by feature: lookup, tracking, map, verification, preferences, reschedule,
                proof-of-delivery, self-service, branding, a11y
  embed/        the widget entry (embed.html)
  i18n/         typed messages (en, vi) and the date context
  ui/           small presentational primitives
mock-server/    the mock API (Node + Hono), with its own tests
public/widget.js  the widget loader for client websites
widget-demo/    a host page with aggressive CSS, served on another origin
```

Dependencies point one way: `features → data → api → domain`. `domain` imports nothing from
React or the network and is where most tests live.

### Three kinds of state, kept apart

| State                                                     | Where                                                                                                      | Why there                                                                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Server state** (tracking, timeline, status)             | TanStack Query cache, key `['tracking', code]`                                                             | Caching, retries, refetch on focus, deduplication. Stream status events are merged _into_ it, because they are changes to server state.       |
| **Live stream state** (driver position, connection state) | `DriverPositionStore` (a tiny external store) + hook state                                                 | Positions change every few seconds; only the map and its caption subscribe (`useSyncExternalStore`), the rest of the page does not re-render. |
| **Private server state** (proof of delivery, preferences) | Separate cache key `['tracking-private', code]`, only fetched with a token, `gcTime: 0`, removed on expiry | Can be dropped without touching public data.                                                                                                  |
| **Session** (verification token)                          | `sessionStorage`, one entry per tracking code                                                              | Survives a reload of the tab ("rest of the session"), gone when the tab closes.                                                               |
| **Local UI state** (form fields, dialog, wizard step)     | Component state                                                                                            | Owned by the form, so a re-verification in the middle of a submit cannot lose what was typed.                                                 |

The data layer is independent of the UI: components use hooks; hooks use a `TrackingApi`
interface injected through context (tests and the widget pass their own); only `src/api` touches
`fetch` and `EventSource`.

---

## Key decisions

### Live updates and reconnection (no gaps, no duplicates)

The contract has no event ids and no `Last-Event-ID`, so the server cannot replay what a client
missed while disconnected. The client therefore owns recovery. Every connection, the first one
and every reconnection, runs the same cycle (`src/data/streamSync.ts`):

1. **Open the stream.** Status events received from now on are _buffered_.
2. **On open, GET a snapshot.** It contains everything that happened while we were away.
3. **Apply the snapshot, then replay the buffer.** Events already in the snapshot are ignored by
   `id`; newer ones are applied.
4. **Live.** Events are applied as they arrive.

Opening the stream **before** fetching the snapshot closes the race: an event that happens during
the GET is in the snapshot, in the buffer, or in both, and both cases are handled.

The merge rules (`src/data/reconcile.ts`) are pure and idempotent, which is what makes "replay
everything" safe:

- an event already in the timeline (same `id`) is ignored;
- the timeline is append-only and kept newest first;
- `status` follows the newest event; a late or replayed older event is added to the timeline but
  never moves the status backwards;
- a snapshot replaces the public data, unless it is older than what we already show: if our
  newest event is missing from it, it was taken before that event (it raced a stream update or a
  mutation response), so we keep what we have. This also stops a background refetch (window
  focus, polling) from undoing a newer stream update or a reschedule that just succeeded.
- driver positions are last-write-wins by their own `at` timestamp. They are applied immediately,
  even during a resync, because they are self-contained.

Failures: a handshake 503, a snapshot 503, the server hanging up every 30-60 s, or a network loss
all end the cycle, and a new one starts after exponential backoff with jitter (0.5-1 s, 1-2 s,
2-4 s … capped at 30 s; reset after a successful sync). Jitter avoids thousands of phones
reconnecting in lockstep after a network blip. Every connection gets a cycle number; callbacks
from a torn-down `EventSource` (a late message, a late snapshot) are ignored.

The native `EventSource` auto-reconnect is deliberately not used: it would reconnect silently and
skip whatever happened in between.

The stream is only opened for `OUT_FOR_DELIVERY` and closed for good once the package is delivered
or the attempt failed. Other non-final statuses are polled every 30 s, so a package leaving the
warehouse while the page is open is noticed and switches to the stream (try JT-1009). When the
stream reports a status change, the full tracking is refetched in the background, because the
stream only carries status and event.

While the tab is hidden or the device is offline the stream is closed, and it resyncs when the
page is visible and online again, which saves battery and data. The connection state is shown as
a small badge ("Live", "Reconnecting…"); it is deliberately not announced to screen readers
because the mock drops the stream every 30-60 s and reconnecting is normally invisible.

### One protected-action flow

`src/features/verification/protectedAction.ts` is the single implementation, used to view the
proof of delivery, to view/edit preferences and to reschedule:

1. **Still allowed?** Check the policy on the latest data. If not, explain and stop, no request.
2. **Verified?** Reuse the session token, or open the postal-code dialog (a promise that
   resolves with a token, or `null` if the recipient cancels).
3. **Submit.**
4. **Handle the answer.**
   - `401` (expired or revoked token): forget the token, ask again ("your confirmation expired,
     nothing you entered is lost"), retry **once** with the same input. The form's state lives in
     the form, which stays mounted, so nothing typed is lost.
   - `409` (became locked meanwhile): refetch, re-run the policy on fresh data and explain _why_
     ("Your delivery changed in the meantime. Too late to change instructions - your package is
     already out for delivery.").
   - `422`: return the per-field reasons to the form.
   - anything else: report it, and for writes refetch the tracking, because the change may have
     gone through even if the response was lost.

It is framework-free and unit tested branch by branch; `useProtectedAction()` binds it to the
cache and the dialog.

**Adding a new protected action** (say "cancel delivery"): add a rule and its lock reasons in
`src/domain/policy.ts`, add the API call to `TrackingApi`, add sentences to the message
catalogue, and call `run('cancelDelivery', token => api.cancel(code, token))` from a component.
The verification, re-verification, 409 and error handling come for free.

### Privacy: the proof of delivery is not on the page "in any way"

`display: none` is not enough. The public `GET` (and the stream's `status` event) include
`proof_of_delivery`, so anything that keeps the raw response would expose it in React state,
the query cache, DevTools, or an `<img>` that loads even if hidden.

So the split happens at the earliest possible point, in the mapper (`src/api/mappers.ts`):
`toPublicTracking()` has no code path that copies the POD; the public model only has a
`hasProofOfDelivery` flag. The photo, receiver and time are fetched separately, with the token,
after verification, into a separate cache entry that is removed when the token expires. No markup
and no image request exist before that. This is covered by tests that inspect the query cache and
the DOM (including a POD arriving on the stream) and was checked in the browser's network panel.

Delivery **instructions are treated the same way**: they routinely contain gate or door codes and
the brief says only the verified recipient may see private details. Viewing them goes through the
same flow. The mock's event descriptions also avoid repeating who received the package.

**Recommendation for the real API:** only include `proof_of_delivery` (and preferences) when a
valid token is presented, and serve the photo from a signed, short-lived URL. The client already
sends the token on that request, so it works unchanged with either behaviour.

### Business rules in one place

`src/domain/policy.ts` is a pure function `getActionPolicy(tracking)` that returns, for each
protected action, `available`, `locked` with a reason code, or `hidden` (irrelevant at this stage,
e.g. the photo before delivery). Components never compare statuses; they render what the policy
says, and the reason codes map to sentences in the message catalogue. The same function is used by
the flow's step 1 and to explain a 409. The mock server enforces the same rules with a separate,
independent implementation (`mock-server/src/rules.ts`), as a real backend would.

### Dates and time zones

All formatting is pure (`src/domain/datetime.ts`) and takes the zone and locale as arguments,
never reading the machine's zone, so it is testable across zones. The test suite itself runs with
`TZ=America/Los_Angeles` so accidental local-time code fails loudly on a UTC CI runner.

- **Instants** (`eta_start`, event timestamps) are shown in the recipient's zone. "Today",
  "Tomorrow" are computed from the _calendar day in that zone_, not "within 24 hours".
- **Calendar dates** (`available_dates`, `YYYY-MM-DD`) are not instants. `new Date('2026-12-01')`
  is UTC midnight, i.e. 30 November in the Americas. They are formatted as calendar values
  (UTC midnight formatted in UTC), so they never shift.
- Windows use `Intl.DateTimeFormat.formatRange`, so "2:00 – 4:00 PM" vs "11:00 AM – 1:00 PM"
  (and 24-hour Vietnamese) is the locale's decision; `formatRangeToParts` splits it for sentences
  like "between 2:00 and 4:00 PM". Windows crossing midnight and DST changes are handled and tested.
- A shared clock ticks every 30 s so "Today" turns into "Yesterday" and "running late" appears
  without a reload.

No date library: `Intl` covers everything needed, which keeps the bundle smaller.

### The fixed map

Leaflet with every interaction disabled: dragging, touch zoom, scroll wheel, double click, box
zoom, keyboard and zoom buttons. On every resize or rotation (`ResizeObserver`) the map is
invalidated and re-centred on the destination.

When the driver is visible the app chooses the zoom. `fitBounds([destination, driver])` would
centre the map on the _midpoint_, breaking the "pin at the centre" rule. Instead
`zoomToKeepVisible()` (pure, tested) solves for the tightest zoom at which the driver's pixel
offset from the fixed centre fits inside the map. The map is hidden from assistive technology and
described in text under it: how far the driver is, or why the driver is not shown yet.

### Branding

Applied as CSS variables on a wrapper element, never on `:root`, so it disappears with the
component. The page renders the neutral Jitsu look whenever it has no data for the current code
(no "previous data" placeholder), and the screen is keyed by code, so the next tracking can never
show the previous client's colour, logo or tab title, even while loading.

The colour is external data: only hex values are accepted (anything else, including attempts like
`red; background: url(...)`, falls back to Jitsu's colour). Text on the brand colour is black or
white, whichever has the higher WCAG contrast; mid-tones where neither reaches 4.5:1 get a nudged
fill. When the brand colour is used as text or thin accents on white, it is darkened until it
reaches 4.5:1, so a pale yellow brand still gets readable links. A logo that fails to load falls
back to the sender's name (try JT-1008).

Colour has two separate jobs, and each one is visible everywhere. Status colours say what is
happening: the same badge appears in the demo list, in the status band and in the widget. The
brand colour says who the package is from, and fills the status band. When only the list showed
status colours and only the detail page showed the brand, an orange "Out for delivery" row opened
onto a navy page and the colour seemed to change meaning.

### Retries: reads vs writes

- **Reads** retry transient failures (503, network, timeout) 3 times with backoff and jitter;
  404/401/other 4xx are never retried. While retrying, the loading state says "the connection is
  slow, still trying" instead of failing at the first 503.
- **Writes are never retried automatically.** `POST /reschedule` is not idempotent: if the
  response is lost, retrying could reschedule twice and burn the recipient's second (and last)
  reschedule. On an uncertain failure the page refetches so the recipient sees what actually
  happened before deciding to try again. (Proposal for the API: accept an `Idempotency-Key`.)
- Requests time out after 15 s instead of spinning forever on a dead connection.

### The mock API

A small **Node server (Hono)** rather than MSW, because it behaves like a real backend: real SSE and
a real network panel, state that survives page reloads and is shared by several tabs and by the
widget on another origin, and a simulation that keeps running when no client is connected, which
is exactly what makes reconnection meaningful to test. Switching to the real API is one URL.

- every request waits 200-1000 ms; ~10% of GETs (including the stream handshake) return 503;
- each SSE connection is closed by the server after a random 30-60 s;
- the simulator dispatches, reveals, moves and delivers drivers on its own timer;
- PATCH/POST really change state (`reschedule_count`, a `RESCHEDULED` event, new window) and
  enforce 401/409/422 independently of the client;
- tokens are scoped to one tracking and expire (15 min, or 60 s with `--demo`).

### The embeddable widget

A client adds:

```html
<div data-jitsu-tracking="JT-1004" data-lang="en" data-theme="auto"></div>
<script async src="https://track.jitsu.example/widget.js"></script>
```

`public/widget.js` (dependency-free ES5) turns each element into an `<iframe>` showing
`embed.html?code=…`. The iframe is what guarantees CSS isolation in both directions; the only
styles touching the host page are inline `!important` styles on the iframe element itself, so even
`iframe { border: 6px solid red !important }` on the host has no effect. The widget reports its
height with `postMessage` (only a number; the loader checks the origin) so it fits without
scrollbars. `JitsuTracking.mount(el)` supports single-page hosts. An iframe also keeps tokens and
storage on Jitsu's origin.

`embed.html` is a second Vite entry built from the page's own parts (see below), without the
router, map or forms: about 95 kB gzip in total, of which 1.4 kB is widget-specific code.

The demo host page (http://localhost:5500, a different origin) uses deliberately hostile CSS:
global Comic Sans, `!important` colours, borders on every `div`, and rules targeting `iframe`.

![](docs/screenshots/widget-on-hostile-host-page.png)

### Light and dark theme

The theme follows the operating system until the recipient presses the sun/moon toggle. The
choice is only stored when it differs from the system's, so toggling back returns to
"follow the system" (including later changes, such as automatic dark mode at night). An inline
script sets `<html data-theme>` before the first paint, so dark-mode users never see a white
flash; the rule itself lives in `src/theme/theme.ts` as small, tested functions.

Both themes are token sets in `styles/global.css`. Client branding gets a light and a dark
variant of its "ink" (the brand colour used as text and accents). The light one is darkened to
4.5:1 against the least favourable background. The dark one is a bright tone of the same hue,
lightened in HSL to 8:1 against the dark surface; it also fills primary buttons, with dark text.
Mixing with white instead (the first version) kept the contrast but turned every brand into a
dull pastel. The large status band keeps the brand's own colour in both themes. Map tiles are
darkened with a CSS filter. The widget stays
light unless the host asks for `data-theme="dark"` or `"auto"`: it lives in someone else's page
and should not guess.

### Start page: demo scenarios and code suggestions

To make reviewing easy, the start page lists the mock's scenarios as large rows with a coloured
status badge (the status is always written out; colour only helps scanning), what each scenario
demonstrates and its postal code. The code field suggests matching scenarios as you type: a WAI-ARIA
combobox, debounced 250 ms, with a simulated 250-600 ms lookup that shows a loading state and is
cancelled when you type past it.

Both are behind `VITE_SHOW_DEMO_CODES` on purpose. **A real tracking page must never suggest codes
from a server**: anyone could enumerate other people's parcels. A production source for the same
component would be the codes this device has already opened.

### Accessibility

- Every state has a heading; focus moves to the headline after client-side navigation, and to the
  relevant section after a dialog replaces the button that opened it.
- The verification dialog is a native `<dialog>` opened with `showModal()`: focus trap, Escape and
  inert background come from the platform; focus returns to the opener.
- The code field is a combobox (list autocomplete) and the language picker a listbox, both with
  the WAI-ARIA keyboard model and `aria-activedescendant`; the result count is announced.
- Announcements through two persistent live regions, only for moments that matter: out for
  delivery, driver nearby, delivered, failed attempt. Never per position update.
- The progress indicator is an ordered list with `aria-current="step"` and text states; the map is
  `aria-hidden` with a text description; the character counter is announced only near the limit,
  debounced.
- 44 px touch targets, visible focus (a soft ring on inputs, a real outline in forced-colors mode),
  reduced-motion respected, all brand colours contrast-checked in both themes.
- axe-core (WCAG 2.1 A/AA + best practices) reports no violations, in light and dark, on the start
  page (also with suggestions and the language menu open), every sample tracking, the dialog, the
  forms and the widget; Lighthouse accessibility is 100.

### Performance on weak networks

Measured with Lighthouse mobile on the production build (`npm run build && npm run preview`, mock
with latency but without random 503s for stable numbers), **real throttling** (slow 4G, 4× CPU),
median of 3 runs, `/track/JT-1004`:

| Change                                                      | First paint            | Headline visible¹ | LCP²     |
| ----------------------------------------------------------- | ---------------------- | ----------------- | -------- |
| Baseline (map already lazy-loaded)                          | 2.08 s                 | 2.73 s            | 4.98 s   |
| + start the tracking request in the HTML, before the bundle | 2.13 s                 | **2.20 s**        | 4.45 s   |
| + static app shell in the HTML                              | **1.25 s**             | 2.13 s            | 4.39 s   |
| + theme, language menu, code suggestions (+3.7 kB gzip)     | 1.29 s                 | 2.20 s            | 4.62 s³  |
| _Tried: Leaflet in the main bundle_                         | _2.40 s_               | _2.46 s_          | _3.91 s_ |
| _Tried: preloading the map chunk during the request_        | _no measurable change_ |                   |          |

¹ A `jitsu:headline-visible` User Timing mark: the moment the plain-language status is on screen,
which is what a recipient opened the SMS link for. ² The LCP element on this page is a map tile.
³ Within run-to-run noise: tile downloads from the public OSM servers vary by a few hundred ms.

What that shows and what was kept:

- **Render-as-you-fetch**: an inline script in `index.html` starts `GET /tracking/:code` while the
  HTML is parsed; the HTTP client adopts that in-flight response instead of sending its own. This
  removes the "download JS, then fetch data" waterfall: −0.5 s to the headline.
- **App shell**: the header is plain HTML, identical to React's, painted before any JS (CLS 0).
- **Leaflet stays lazy.** Bundling it improves Lighthouse's LCP (because the LCP element is a tile)
  but delays first paint and the headline by ~0.3 s. The headline is what matters, so the map
  loads after it. Preloading the chunk did not help (tile downloads dominate) and was removed.
- Small by construction: no UI kit, no date or i18n library (`Intl`), system fonts, the widget
  bundle has no router or map, a `preconnect` to the tile server.
- The stream is closed while the tab is hidden; polling of non-live statuses pauses in background.
- Map tiles are not requested at retina resolution: sharper on high-DPI phones but ~4× the data.

Lighthouse (default simulated throttling) on the final build: tracking page performance 88,
accessibility 100, best practices 96 (the low-resolution tiles above); start page 99-100.

---

## What is shared between features and the widget

| Shared piece                                                     | Used by                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `TrackingApi` + mappers (`src/api`)                              | page, widget, every hook                                                    |
| `trackingQuery()` (one query definition, one merge rule)         | page query, stream resync, 409 refresh, widget                              |
| `TrackingStreamSync` + `useLiveTracking` + `DriverPositionStore` | page and widget (live status), map (positions)                              |
| `getActionPolicy()`                                              | the three action panels, the protected flow (pre-check and 409 explanation) |
| `runProtectedAction()` / `useProtectedAction()` + `VerifyDialog` | proof of delivery, preferences (view and save), reschedule                  |
| `usePrivateDetails()`                                            | proof of delivery and preferences                                           |
| `selectHeadline()` + `statusText()`                              | page hero and widget card                                                   |
| `ProgressSteps`, `ConnectionBadge`, `BrandScope`, `BrandLogo`    | page and widget                                                             |
| `StatusBadge`, `.control` input style, theme tokens              | demo list, suggestions, every form; page and widget (theme)                 |
| `useTrackingAnnouncements` + `LiveAnnouncer`                     | page and widget                                                             |
| `datetime.ts`, `branding.ts`, i18n catalogues                    | everything that shows a date, a colour or a sentence                        |
| `AppProviders` (query client, API, i18n, announcer)              | page and widget entries                                                     |

The widget is not a copy: it composes these pieces with its own compact layout (one component,
`src/embed/TrackingWidget.tsx`).

---

## Assumptions

| Ambiguity                           | Assumption                                                                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preferences during `FAILED_ATTEMPT` | Locked, following the brief literally (only `LABEL_CREATED` / `AT_WAREHOUSE`); explained in the UI, reschedule stays available.                                                                           |
| After rescheduling a failed attempt | The mock moves the package back to `AT_WAREHOUSE` with the new window and adds a `RESCHEDULED` event.                                                                                                     |
| "Recipient's local time zone"       | The device's zone (the API gives no zone for the address). `?tz=` overrides it for demos.                                                                                                                 |
| "Driver is nearby"                  | The first time a position is known (null → value).                                                                                                                                                        |
| Streaming for other statuses        | Stream only `OUT_FOR_DELIVERY`; poll other non-final statuses every 30 s to notice a dispatch.                                                                                                            |
| Error bodies                        | `{ error: CODE }` as in the contract's 404. 401 codes `INVALID_POSTAL_CODE` / `INVALID_TOKEN`; 422 is `{ error: 'VALIDATION_FAILED', fields: { name: REASON } }`. The client also copes without `fields`. |
| Instruction length                  | 250 Unicode code points after trimming (so an emoji counts as 1), on both sides. No `maxLength`, so a long paste is not silently cut.                                                                     |
| Privacy of preferences              | Treated as private like the POD (see Privacy).                                                                                                                                                            |
| Session                             | `sessionStorage`, per tracking code, considered expired 10 s early; a 401 is still handled.                                                                                                               |
| Lower-case URLs                     | `/track/jt-1004` redirects to `/track/JT-1004`.                                                                                                                                                           |
| Server text                         | Event descriptions come from the API in English and are shown as is; the event type label is localised. A real API could honour `Accept-Language`.                                                        |
| Mock time zone                      | The mock places addresses in the zone of the machine running it, so sample windows look natural at any hour (`MOCK_TIMEZONE` overrides). The client makes no such assumption.                             |

---

## Testing

`npm test` runs 206 tests (Vitest; jsdom for the app, Node for the mock):

- **Permissions**: policy table for every status, reschedule limits, no dates, POD availability.
- **Time zones**: one window seen from 7 zones (UTC−11 to UTC+14), midnight crossing, DST, calendar
  dates in negative offsets, Vietnamese output.
- **Reconnection**: `TrackingStreamSync` with fake timers and a fake transport: buffering during
  the snapshot, recovering events missed while disconnected without duplicates, stale connections
  ignored, backoff growth and reset, terminal status, suspend/resume, position ordering.
- **Merge rules**, **protected flow** (every branch: locked, cancel, 401 → re-verify → retry with
  the same input, repeated 401, 409, 422, network), **HTTP** error classification and timeouts,
  **mappers** (no POD or preferences in public data), **branding** contrast across light/dark/mid
  colours and hostile values, **map** zoom maths, **i18n** placeholders and plurals, **theme**
  (follow the system, explicit choice, back to the system).
- **Component tests** through the real routes and providers with an in-memory API: invalid codes
  never call the API, 404 not retried, 503 retried, Retry button, POD absent from cache/DOM until
  verified (also when it arrives on the stream), branding gone while the next tracking loads, the
  preferences form keeping typed text when the token is dropped, a cancelled verification not
  verifying anyone nor blocking the next one, code suggestions (debounce, keyboard selection,
  empty state), and the back link (history back vs. start page).
- **Mock server**: token scoping and expiry, 401/409/422, reschedule effects, simulator.

Also checked manually and with scripted browser runs: all flows at 360 px, keyboard-only use,
axe-core, Lighthouse, and the widget on the hostile host page. An independent review pass found
a handful of race conditions (typed text lost on token expiry, a cancelled verification answering
late, a stale poll overwriting a reschedule, private data written back after expiry, the
resync joining an older request, a body read outside the timeout); each is fixed in its own
commit, with a regression test where it was practical. Recording the walkthrough (scripted with
Playwright against the production build and the mock's real failure rate) worked as one more
end-to-end pass and caught a few more: a transient 503 during a resync surfacing as a page-level
error, suggestions covering a validation message, and a widget's `data-lang` overwriting the
visitor's saved language for every other widget on the page.

---

## Production notes and next steps

- **API**: send event ids (enables `Last-Event-ID` and server-side replay), return private fields
  only with a token, signed short-lived photo URLs, `Idempotency-Key` on reschedule, rate-limit
  `/verify` (a 5-digit postal code is guessable), consider an httpOnly SameSite cookie instead of a
  token in `sessionStorage`.
- **Security headers**: CSP with the hash of the inline boot script; `frame-ancestors 'none'` on the
  page and allowed for `embed.html` only.
- **Hosting**: SPA fallback for `/track/*`; long-lived caching for hashed assets.
- **Maps**: a commercial or self-hosted tile provider (the public OSM tile servers are not meant for
  production traffic).
- **Observability**: report the headline mark, LCP and reconnect counts from real devices (RUM).
- **Tests**: a few Playwright end-to-end tests in CI against the mock (the flows were scripted
  locally but are not in the repo).
