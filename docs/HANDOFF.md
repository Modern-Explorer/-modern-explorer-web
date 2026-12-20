# HANDOFF — Mobile BottomNav

## What shipped
A floating, pill-shaped bottom nav bar for mobile (≤767px). Desktop, the top `Navbar`, and the hamburger are unchanged.

- `src/components/BottomNav.tsx` — mounted once in `App.tsx` and `entry-server.tsx` (next to `Navbar`) so it is in the prerendered HTML. Show/hide is **CSS only** (`index.css`, 767px breakpoint) → no hydration mismatch / layout shift.
- `src/data/bottomNav.json` — items + More-sheet config (see below).
- `src/utils/track.ts` — `trackBottomNav(label)` fires GA4 `bottom_nav_tap` `{ item_label }` when `window.gtag` exists. Called on every bar and More-sheet tap. (VHE `site_id` tracker intentionally NOT added.)
- `index.css` — `BottomNav` block at the end; Mesa mobile offsets (`.mesa-orb`/`.mesa-chat` ≤480px rule + a 481–767px block in `Mesa.tsx`).

Items: Home `/` · Reports `/field-reports` · **Join** `/membership` (centre, accent) · Tours `/upcoming` · More (sheet).
**Tours → `/upcoming`**: that page *is* the tours page (title "Upcoming Tours & Expeditions"; note `#mesa-tours` lives on the Home page, not on /upcoming), so no homepage anchor was needed.
More sheet = `navLinks.json` (same source as hamburger) + `more.extra` (Field Lab `/lab`, YouTube), deduped by href, `more.exclude` removes `/threshold`.

Behaviour: `aria-current` on active item, 48px+ targets, `:focus-visible` ring, reduced-motion respected, Esc / overlay / ✕ close the sheet (focus restored), sheet closes on route change, body scroll locked while open, bar slides away when the on-screen keyboard is open (`html.bn-kb-open`, visualViewport + focused text field), `env(safe-area-inset-bottom)` honoured, mobile footer gets extra bottom padding (`#root > footer`).

## Config: `src/data/bottomNav.json`
```json
{ "items": [ { "id", "label", "href", "icon": "home|reports|join|tours|more", "accent?": true, "type?": "more" } ],
  "more": { "title", "extra": [ { "href", "label", "external?", "newTab?" } ], "exclude": ["/threshold"] } }
```
Exactly one `type: "more"` item opens the sheet. New icons: add a path to `PATHS` in `BottomNav.tsx`.

## Z-index map
| z | layer |
|---|---|
| 100 | Navbar |
| **8000** | **BottomNav bar** |
| 8001 / 8002 | More-sheet overlay / sheet |
| 9000 | `.mcd-sheet-overlay` |
| 9990 | FieldReports overlay |
| 9997–9999 | Mesa field note / chat / orb; BookingDrawer (backdrop 9998, drawer 9999); WaitlistModal (9998/9999) |
| 10100 | WaiverModal |

Mesa (9997+) would paint over the More sheet, so `html.bn-sheet-open` hides Mesa while the sheet is open.
Mesa vs BookingDrawer (both 9999) was checked at 360px: **not a real overlap** — the drawer is later in the DOM and covers the orb and the bar. No change made.

## CSS contract
`--bn-h` (64px) and `--bn-offset` (= bar + 12px inset + safe-area) are defined on `:root`. Anything fixed to the bottom on mobile should use `bottom: calc(var(--bn-offset) + …)`.

## Porting to another site
1. Copy `BottomNav.tsx`, `bottomNav.json`, `utils/track.ts`, and the "BottomNav" block of `index.css`.
2. Edit `bottomNav.json` (items, extras, excludes). The component expects a `navLinks.json` array of `{href,label,external?}` — point the import at that site's nav source.
3. Map colours: uses `--accent`, `--accent-dim`, `--text`, `--text-muted`, `--border`, `--font-heading`; define them or edit the CSS.
4. Mount `<BottomNav />` inside the Router next to the top nav, in both client and SSR entry.
5. Lift any bottom-fixed widgets (chat launchers, cookie bars) with `--bn-offset`; keep their z-index above 8002 only if they should cover the bar.
6. Tracking: `track.ts` is a no-op without `gtag`; swap the event name/params as needed.

## Verification done
Playwright (headless, 360 & 412px, 15 routes incl. 404): bar visible, on top, ≥48px targets, no horizontal scroll, Mesa orb clear of bar, footer content clear of bar, More sheet opens/closes (button, Esc, overlay), `/threshold` absent. Not tested on a real device keyboard (logic is visualViewport-based).
Lighthouse mobile (homepage, local headless, 3 runs, noisy ±3): before 90/86/84 (median 86); after (live) 100/100/97 (median 100). Run-to-run noise is large, but there is no drop.

---

# Deploy & booking-paused notes (2026-12-19)

## Droplet deploy: `/root/deploy.sh [target...]`
| target | what it does |
|---|---|
| `website` (default, no arg) | pull, install, **build into `dist.new`/`dist-ssr.new`, swap into place only if the build succeeded**, sync Field Lab nav, restart `marketing-api` |
| `console` | runs `/var/www/vhe-console/deploy/deploy-droplet.sh`. **Only when named.** Not run since before the payments v1 work — check how far behind it is first (checkout was on `feat/round-d-tiles` @ `1d33efc`, 16 commits behind `origin/main`; deploy script `git reset --hard`s to main, runs migrations 180/181 at startup, syncs nginx vhosts, rebuilds the SPA). |
| `booking` | Booking API + Booking Frontend, **guarded by `BOOKING_ENABLED=0`** at the top of the script → prints `booking paused, skipped`, exits 0. |

- A failed website build exits 1 with `ERROR: website build FAILED — live site left untouched…`; `dist/` is never touched. Proven on the droplet with a deliberate type error: site stayed 200, `dist/index.html` hash unchanged, `marketing-api` not restarted.
- Build output location is controlled by `DIST_DIR` / `SSR_DIR` (default `dist` / `dist-ssr`), read by `package.json` build, `scripts/prerender.mjs`, `scripts/generate-lab-nav.mjs`. Local `npm run build` is unchanged.
- The swap is two `mv`s (live→`.old`, `.new`→live), a gap of milliseconds, not a single atomic rename.
- Booking Frontend (guarded section) also builds into `dist.new` and swaps (`npm run build -- --outDir dist.new`, assumes the build script ends in `vite build`; **untested** because booking is paused).
- The VHE Console's own script builds in place (vite empties `dist/` first), so a failed SPA build there leaves no bundle. Left alone.
- Old script backed up at `/root/deploy.sh.bak.20261219_202204`. The old script's `pm2 restart booking-api` failed (no such process) and aborted every deploy after the website step; the booking section now does `pm2 start ecosystem.config.js` if the process isn't registered.

## Booking is PAUSED (since ~2026-11-26)
Deliberately offline: `booking-api` is not in PM2; nginx returns 503 for `api.modernexplorer.me` and `/api/availability` etc., `app.modernexplorer.me` redirects to `/booking/` (static `/var/www/booking-paused`).
**While paused (decision 2026-12-19): the booking path is waitlist + private-tour request — see "Paused lead capture" below. Azimuth hookup is parked until spring; booking-api stays off.**
**To bring booking back:** (1) restore the nginx config + start `booking-api` (human-in-the-loop: live Stripe), (2) set `BOOKING_ENABLED=1` in `/root/deploy.sh`, (3) set `BOOKING_PAUSED = false` in `src/config/booking.ts`, deploy website.

## Paused state in the site
`src/config/booking.ts` → `BOOKING_PAUSED` (single flag). When true the BookingDrawer shows "Bookings aren't open yet" + "Join the waitlist →" (`/membership`) and makes no availability/waiver calls. Before this, the drawer showed an empty calendar ("No available tour dates at this time.") with no explanation. Home `#mesa-tours` and /upcoming tour-card labels read **"Dates coming soon"** while the flag is on, and revert to "Now Available" automatically when `BOOKING_PAUSED = false`. Home keeps the $35 price and "Book This Tour" button.

## .gitignore
The bare `data` line also hid `src/data/`. Now only `/server/data/` and `/data/` (+ `*.db*`) are ignored; `src/data/` is tracked normally.

## Mobile header "Book Tour" pill (2026-12-19)
`Navbar.tsx`: compact pill (`.nav-mobile-book`) between logo and hamburger, ≤767px only (CSS show/hide, no hydration mismatch). Calls `useBooking().open`, fires GA4 `book_tour_tap {location:'mobile_header'}` via `trackEvent`. 48px tall, ~94px wide; hamburger is now a 48px target. Desktop unchanged.
Verified (headless Playwright, local and live): 17 routes × 360/412px — pill visible, 48px, no wrap/overlap, no horizontal scroll, no "Now Available" text; pill opens the paused drawer. Not tested on a real device.

## Paused lead capture (2026-12-19)
Drawer (opened by the header pill, Home card, /upcoming card) says "Dates coming soon — join the list or request a private tour." and offers two paths:
- **Join the list** → `WaitlistModal` with `source='me-waitlist'` (tour-dates variant) → `POST /api/waitlist`. **Consent checkbox is required** (server returns 400 without `consent:true`; applies to the Frontier/membership waitlist too since it shares the modal).
- **Request a private tour** → `TourRequestForm` (inline) → `POST /api/private-tour` (new; only while `BOOKING_PAUSED`; when unpaused the form goes back to booking-api `/tour-request`). Optional "email me when dates open" checkbox.

Both: stored in `server/data/{waitlist,private-tours}.json` on the droplet (source of truth, `consoleSynced` flag shows push result), pushed to the Console via the **existing** `POST /api/ingest/leads` (`CONSOLE_INGEST_URL/KEY` in marketing `.env`), emails via Resend (requester confirmation + owner notification: waitlist → `waitlist@modernexplorer.me`, private tour → `hello@modernexplorer.me`, override with `PRIVATE_TOUR_NOTIFY_TO`). Rate-limited per IP (6/10 min, in-memory), honeypot, user text HTML-escaped in emails.

Console mapping (no Console change, no Console deploy): waitlist → `type:'expedition-waitlist'`, `source:'me-waitlist'`; private tour → `type:'contact'`, `source:'me-private-tour'`; `meta` = `{schema:'me.lead.v1', kind, phone, desired_date, group_size, interest, consent:{email_updates, text, at}}`; `external_id` `mktg-wl-*` / `mktg-pt-*`.
**Not versioned:** the Console endpoint has no `/v1` path (only `/api/internal/v1/*` exists). I did not add one — that is a Console change + deploy and the Console is 16 commits behind main. Payload is versioned via `meta.schema`. A dedicated `type` for private tours would also need a Console change (`VALID_TYPES`); use `source` to filter meanwhile.
**nginx:** added `private-tour` to the marketing-API regex in `/etc/nginx/sites-enabled/modernexplorer` (backup in `/root/nginx-backups/modernexplorer.pre-private-tour.*`). Any new marketing `/api/<x>` route needs the same.
Side effect to know: the Console auto-creates a `customers` row (stage lead/waitlist) per lead.
E2E (live, 2026-12-19): both endpoints → 200, both rows landed in the Console with correct source/meta/consent, no mail errors (used `delivered+…@resend.dev` addresses so no real inbox was mailed; the owner notification did go to the real hello@/waitlist@ inboxes). Test leads, their 2 auto-created customers and the local JSON entries were deleted. Missing consent → 400 verified. Playwright 360/412 (routes intercepted): CTA wording, drawer, both forms, consent gate, payloads.

# /membership photos + Mesa hint opt-out (2026-12-20)

## Membership photos
The six feature cards on `/membership` show self-hosted mood photos (Unsplash, 800×450 WebP in `public/membership/`) instead of "Screenshot coming". Driven by `src/data/membershipPhotos.json`, keyed by `FEATURES[].slot` in `src/pages/Membership.tsx`. To swap in your own: drop a 16:9 WebP in `public/membership/`, edit that slot's `src/width/height/alt/position`. Sources: `docs/membership-photo-credits.md`. Image box is `aspect-ratio:16/9` so nothing shifts; `loading=lazy`, `decoding=async`. Not captioned as screenshots.
Photos were fetched via Unsplash's `/photos/<id>/download` endpoint (search pages are behind an Anubis bot wall; not bypassed).

## Mesa hints opt-out
`Mesa.tsx`: the field-note pop-ups ("hints") now have ✕ (dismiss this one) and "Turn off hints". Off persists in `localStorage['mesa_hints_off']='1'` (try/catch; falls back to this page view only). Off stops `showFieldNote` (scroll notes + `mesa:field-report` events, orb pulse included); orb and chat unaffected. Chat footer has the on/off toggle. 48px targets ≤767px. GA4 via `trackEvent`: `mesa_hints_off` / `mesa_hints_on` `{location:'popup'|'chat'}`. State is read after mount so SSR markup is unchanged.

## Verified
Headless Playwright 1280/412/360 (local build): 6 photos decode, lazy, 800×450 attrs, no shift attributed to photos, no h-scroll; ✕ dismisses without turning off; off survives reload; chat toggle turns on; on survives reload; targets ≥48px on phone; note clear of bottom nav. Live: HTML references all 6 images (200 image/webp), no "Screenshot coming", `mesa_hints_off` in live `Mesa-*.js` chunk. Droplet at `3abc0e2`.
Lighthouse mobile /membership (live, 3 runs, headless Chrome): before 89/90/90, after 90/90/91. CLS ≈0.09–0.18 both before and after.

## Known /membership issues — ALL FIXED 2026-12-20 (see below)

# Mobile polish slice (2026-12-20, commit 5965b3b)

- **Footer** (`Footer.tsx`): inline styles moved to `.ft-*` classes (desktop values copied exactly; desktop footer still 596px). Phone (<768px): socials wrap in a 3-col grid, 8 links in one 2-col grid (Home/Field Reports/Upcoming Tours dropped — bottom nav has them; headings visually hidden), logo/blurb hidden, all targets >=44px, copyright `--text-muted`, coordinates `#7383a0`. 1,502px -> 604px at 360/412, no overflow (cause was the non-wrapping social row). CTA reads `BOOKING_PAUSED`: "Dates coming soon — join the list" + "Join the List", same `openBooking` drawer as the tour cards; reverts to "Book Now / Reserve a Spot" when the flag is false.
- **CLS**: the Suspense fallback was `100vh - 72px`, so the footer sat in the first viewport until a lazy route rendered, then jumped (CLS 0.09 on every lazy route at 1280). Fallback is now `100vh` (App.tsx + entry-server.tsx). 1280 CLS 0.09 -> <=0.02 (/membership 0.005).
- **/membership**: <768px cards = scroll-snap row (`.mb-cards`), next card peeks 24px, 6 dots (44px targets), ArrowLeft/Right on the focused row, dot buttons, carousel ARIA, no smooth scroll under reduced motion. >=768 grid unchanged. Hero `min-height:100svh` (100vh fallback), tighter padding, "Member Login" in flow with spacing.
- **Mesa** (revised 2026-12-20, supersedes the edge tab, which collided with text on 12/16 routes): <768px the orb is the original Mesa orb artwork (same SVG/gradient as desktop; generic chat icon removed, 2026-12-20) at 64px, docked in the BottomNav row, right of the bar (same height/baseline). `index.css` `.bn-bar { right: calc(12px + 64px + 8px) }` reserves the slot (no shift when Mesa mounts; the five nav items are ~48.4px wide at 360px, labels fit — Reports is the widest at 40.9px). Button hides with the bar on `html.bn-kb-open`. Chat and hint pop-ups sit `--bn-offset + 8px` above the row; ✕ / Turn off hints / toggle unchanged. Desktop orb unchanged. No gutter changes. Code: phone block in `Mesa.tsx` + the 480px rules in `index.css`. If the nav gets a 6th item, the 360px fit must be re-checked (48px floor).
- **Extra fix**: `.grid-2/3/4 > *{min-width:0}` on phone — /upcoming text was clipped at the right edge (column stretched to 407px inside overflow:hidden).

## Verified (live, headless Playwright)
16 routes x 360/412: no h-scroll, footer 604px, no "Reserve" text, footer targets >=44px, bottom nav + 48px "Book Tour" pill intact, tab docked and clear of the bar, tab covers no text/controls at any scroll position, tab tap opens/closes chat (/ and /membership), cards snap (programmatic + real touch swipe), dots/keys work. 1280 x 16 routes: no h-scroll. Lighthouse mobile (3 runs, noisy): / before 59/78/95, after 75/99/99; /membership before 98/100/86, after 100/100/100; mobile CLS ~0 both (the shift only appeared at 1280).
Not tested on a real device.

Verified live (headless, 16 routes x 360/412): items >=48 with labels fitting, button >=48, same row/height as bar, chat opens above the bar, hint above the button with ✕/Turn off hints >=48 (turn-off persists), button hides with `bn-kb-open`, no h-scroll. Real on-screen keyboard not tested.

Mesa orb on phone: small glow only (`mesaTabPulse`/`mesaTabNote`, <=16px spread) so it does not tint nearby nav text; open state = accent outline.
