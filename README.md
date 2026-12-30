# Hisab — a pocket ledger in Bikram Sambat

A private personal finance tracker built with **Next.js 16 (App Router)**, **React 19**, **TypeScript** and **Tailwind CSS v4**. Every date is a **Bikram Sambat (BS)** date — there is no AD calendar anywhere in the UI. Amounts are in **Nepali rupees (NPR)** with lakh/crore grouping (`Rs. 1,23,456`).

It is designed phone-first: install it to the home screen like an app, keep using it with no signal, lock it behind your fingerprint, and move your ledger between phones with a sync code. There is no account, no login, no server and no analytics. Your ledger lives in this browser only.

| | |
| --- | --- |
| ![Phone dashboard](screenshots/v3/m-home.png) | ![Desktop dashboard](screenshots/v3/d-home.png) |
| ![Sync](screenshots/v3/d-sync.png) | ![More](screenshots/v3/m-more.png) |

## What's inside

| Area | What you can do |
| --- | --- |
| **Home** | Calendar-leaf hero with today's BS date and total balance, money in / out / saved for the selected BS month, "Where it went" donut, budget watch, savings goals rail, recent transactions |
| **Activity** | Add, edit, delete income, expense and transfers; search; filter by type, BS month, category and account; day-by-day groups with BS dates and weekdays |
| **Accounts** | Cash, bank, digital wallet (eSewa, Khalti…), savings and credit accounts with opening balances; live balances; transfers between accounts; delete protection when transactions exist |
| **Budgets** | A monthly NPR limit per expense category; progress bars, % used, over/under, totals; per-month view with the BS month navigator |
| **Goals** | Savings goals with target, saved amount, optional BS deadline, months remaining, and "Add money" contributions |
| **Reports** | 6 or 12 BS month range; totals, averages and savings rate; month-by-month table; income vs expense bars; category breakdown donut for the anchor month |
| **Sync** | Send your ledger to another phone as a code, or bring one in with Merge / Replace — no account needed |
| **More** | Install instructions for Android and iPhone, App lock shortcut, online status, shortcuts to everything |
| **Settings** | Name, hide amounts (privacy), Nepali numerals, **App lock (fingerprint)**, full category management (name, type, icon, colour), JSON backup export/import, CSV export, reset |

Also included: empty states everywhere, skeleton loaders, toast notifications, confirm dialogs for destructive actions, keyboard-accessible dialogs with focus trap, `prefers-reduced-motion` support, and 44px+ touch targets.

## Install it on a phone

Hisab is a **PWA** (progressive web app). Once it is served over HTTPS (or `localhost`), open it in the phone browser and install it:

- **Android (Chrome, Edge, Brave):** tap **Install** on the banner at the top of Home, or open **More → Install Hisab on this phone**. If the banner is not shown, use the browser menu → **Install app / Add to Home screen**.
- **iPhone / iPad (Safari):** tap **Share → Add to Home Screen**. iOS does not expose an install prompt, so the app shows these steps on **More**.
- **Desktop:** the install icon in the address bar, or **More → Install**.

Installed, it opens full screen with its own icon, keeps the same ledger, and works without a connection.

### Offline support

A service worker (`public/sw.js`) precaches every screen together with the hashed scripts, styles and fonts each screen needs, so a route you have never opened still loads with no signal. While offline:

- every screen you have already installed the app for opens normally and entries keep saving to this phone;
- a banner and a small "Offline" pill in the header tell you that you are offline;
- moving between bottom tabs works offline (RSC payloads are cached separately from pages);
- if a page was never cached, the styled `offline.html` fallback appears.

The service worker is registered **only in production builds**, so `npm run dev` never serves you a stale cached shell while you edit. To test offline locally: `npm run build && npm run start`, open the app once so the worker installs, then switch the browser to offline in DevTools → Network.

## Sync without an account

Sync is deliberately serverless. There is no sign-up, no email, no cloud database.

1. On the phone that has the newer entries, open **More → Sync between phones** and tap **Create sync code**. Your ledger is compressed (deflate-raw) and packed into one text code that starts with `HSB1.` (or `HSB0.` on browsers without `CompressionStream`), with an 8-character FNV-1a checksum.
2. Send that code through any chat app you trust, or tap **Share code** to use the system share sheet. If the app is published online, **Copy link** also produces a `…/sync#c=<code>` link that opens the preview directly.
3. On the other phone, paste the code under **Bring in from another phone**, tap **Check code**, review what would change, then choose:
   - **Merge into this phone** — keeps records from both phones. Every record carries an `updatedAt` stamp; when both sides changed the same record, the newer edit wins. Deletions are recorded as tombstones so a merge cannot resurrect something you deleted.
   - **Replace this phone** — discards this phone's ledger and uses only the code's ledger (privacy setting stays local).

A few things to know:

- Nothing runs in the background. Changes travel only when you create and send a new code, so after adding entries on both phones, create a code on each and merge both ways.
- Codes are not uploaded anywhere. Anyone who has a code can read the ledger inside it, so send it only to your own devices.
- A damaged or incomplete code is rejected with a plain explanation (checksum mismatch, wrong prefix, unreadable content); a bad code never changes your data.
- Sync is not encrypted — use **Settings → Export backup (JSON)** if you want a password-protected archive instead.

## Fingerprint app lock

Settings → **App lock** turns Hisab into a fingerprint-gated app. Once it is on:

- the ledger is not rendered at all until the phone confirms your fingerprint — no sidebar, no tabs, no amounts in the page;
- Hisab asks again on every fresh open, after a reload, and when it comes back from the background after a minute;
- the lock screen has exactly one control: **Unlock with fingerprint**. There is no PIN, no passcode, no pattern, no reset code and no "forgot" path inside Hisab;
- turning the lock off (or enrolling again) also requires a fingerprint check first;
- the credential never leaves the phone: it is a WebAuthn platform credential (`hisab.lock` in localStorage) tied to this browser and this device's screen lock. No biometric data is stored or sent anywhere.

**If the fingerprint stops working** (sensor broken, credential removed because the phone's screen lock was removed, new phone), the only way forward is **Erase Hisab and start over** on the lock screen. That deletes the ledger on this phone; it does not unlock it. Export a backup from Settings before you rely on the lock alone.

Requirements and honest limits:

- **HTTPS or localhost.** Fingerprint prompts need a secure context. A phone opening `http://192.168.x.x:3000` cannot use the lock (or install the app) — publish Hisab on HTTPS (Vercel, Cloudflare Pages, Netlify…) or use an HTTPS tunnel. On the PC, `localhost` works with Windows Hello / Touch ID.
- **The OS owns the prompt.** Hisab itself offers no fallback, but Android, iOS, Windows and macOS decide what their system prompt shows — if the fingerprint is not recognised, the system sheet may still offer the phone's own lock-screen PIN. A web page cannot switch that off.
- **Any finger enrolled on the phone works.** To make the lock truly yours, keep only your own fingerprint enrolled in the phone's lock screen settings.
- **A lock screen, not encryption.** The ledger stays in browser storage; the lock keeps the app's UI shut, but someone with your unlocked phone and technical tools could still reach the stored data. Treat it as a strong privacy screen.
- Fingerprint lock is per device. Sync codes never carry it, so each phone enrolls its own fingerprint.

## Bikram Sambat calendar — accuracy

- Data: month lengths for **BS 2000–2090** (91 years) in `src/lib/bs-data.ts`, anchored at **BS 2000-01-01 = AD 1943-04-14**.
- Cross-checked against an independent Nepali calendar library for all 33,238 dates through BS 2083: **0 mismatches**.
- `npm run verify:bs` runs **99,726 assertions**: every date round-trips BS → AD → BS, days are contiguous, weekdays advance correctly, year lengths are 365/366, month lengths are 29–32, and known Nepali New Year dates match (2081 → 2024-04-13, 2082 → 2025-04-14, 2083 → 2026-04-14).
- Today's date is resolved in **Asia/Kathmandu**, so it is correct even if the viewer's machine is in another timezone.
- Future months from **BS 2084** are projections (the official calendar is not published yet) and may shift by a day.
- All conversions run in UTC, so local timezones can never shift a date.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Production:

```bash
npm run build
npm run start
```

Other scripts:

```bash
npm run verify:bs   # calendar assertions (tsx)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
```

End-to-end check of the production build (service worker, offline navigation, sync round trip, privacy mode, no sample data). It needs a running `npm run start` and `playwright-core` with Google Chrome installed:

```bash
npm i --no-save playwright-core
node scripts/verify-browser.mjs http://localhost:3000   # PWA, offline, sync, privacy
node scripts/verify-lock.mjs http://localhost:3000      # fingerprint lock via Chrome's virtual authenticator
```

## Data & privacy

- State lives in `localStorage` under the key `hisab.v1` and is validated on load (malformed records are dropped; dangling references are cleaned).
- **Hide amounts** masks every rupee figure — cards, charts, labels, budgets, goals, rows and confirmation dialogs — and is remembered between visits.
- **Export backup (JSON)** / **Import backup** round-trips everything; **Export transactions (CSV)** produces an Excel-friendly file with BS dates.
- **Reset** clears the ledger but remembers your name and privacy setting, and tombstones every removed record so an old sync code cannot bring deleted data back.
- **App lock** lives in its own key (`hisab.lock`) and is never synced. Erasing from the lock screen removes every Hisab key on the device.
- Other open tabs stay in sync through the `storage` event.

## Design

The interface is called *Pocket Patro*: a phone-first ledger rooted in the Nepali patro (calendar leaf) and the khata (ledger book).

- **Palette:** river-stone celadon paper `#e9efe8`, deep pine sidebar `#10241f`, brand green `#1b5e4f`, simruk crimson `#c92a3e` for spending, marigold `#d99212`, lapis `#2f4f8f`.
- **Type:** **Khand** (Devanagari-first condensed display) for day numbers, amounts and headings; **Mukta** for body copy and forms.
- **Layout:** bottom tab bar on phones (Home, Activity, raised crimson Add button, Budgets, More) with a sidebar from `lg:` up; bottom-sheet modals on phones; the one bold element on Home is the dark calendar-leaf hero with a torn top edge and a giant BS day number.
- **Logo:** cream "हि" on deep pine with a crimson binding rule, generated to PNG icons by `scripts/gen-icons.mjs` (needs `npm i --no-save sharp`).

## Project layout

```
src/
  app/
    layout.tsx               fonts, metadata, install-prompt catcher, providers
    manifest.ts              PWA manifest (icons, shortcuts, standalone)
    page.tsx                 Home: calendar-leaf hero, month strip, donut, budgets, goals, recent
    transactions/page.tsx    Activity: filters, grouped list, edit/delete
    accounts/page.tsx        accounts + opening balances
    budgets/page.tsx         monthly category budgets
    goals/page.tsx           savings goals
    reports/page.tsx         trends, table, breakdown
    sync/page.tsx            create/read sync codes, merge/replace preview
    more/page.tsx            install guide, shortcuts, privacy note
    settings/page.tsx        profile, display, app lock, categories, backup, reset
    icon.svg, apple-icon.png app icons
  components/
    pwa.tsx                  online status, install prompt, service-worker registration
    app-lock.tsx             AppLockProvider, LockScreen, LockSplash
    install-banner.tsx       "Put Hisab on your home screen" banner
    shell.tsx                sidebar, phone top bar, bottom tabs, offline banner, quick-add
    bs-date-picker.tsx       BS calendar + portal popover field
    charts.tsx               SVG/CSS bar + donut charts
    transaction-modal.tsx    add/edit transaction dialog
    transaction-row.tsx      shared row
    month-nav.tsx            BS month stepper
    page-header.tsx          page title block + skeleton
    toast.tsx                toast provider
    ui.tsx                   buttons, cards, modal/bottom sheet, fields, etc.
  lib/
    bs-data.ts               BS month-length table (2000–2090)
    bs.ts                    BS ↔ AD conversion and formatting
    format.ts                NPR / lakh formatting
    selectors.ts             balances, monthly totals, breakdowns
    storage.ts               validation, persistence, JSON/CSV export
    defaults.ts              default accounts/categories (never seeds fake transactions)
    sync.ts                  sync code encode/decode, merge, device info, last-sync metadata
    applock.ts               WebAuthn fingerprint enroll/verify, lock config, erase
    store.tsx                React context store + actions (updatedAt stamps, tombstones)
    types.ts                 shared types
public/
  sw.js                      service worker (precache shell, offline strategies)
  offline.html               offline fallback page
  icons/                     generated PWA icons (192, 512, maskable, Apple touch)
scripts/
  verify-bs.ts               calendar test suite
  verify-browser.mjs         production browser checks (PWA, offline, sync, privacy)
  verify-lock.mjs            fingerprint lock checks (virtual authenticator)
  gen-bs-data.mjs            regenerates bs-data.ts from bs_table.json
  gen-icons.mjs              regenerates PWA icons from the logo mark
  bs_table.json              raw verified month-length table
screenshots/v3/              current app screenshots
```

## Notes

- Next.js 16 "Cache Components" blocks reading the current time during prerender, so the app shell is wrapped in a `<Suspense>` boundary and the BS date is read through `useSyncExternalStore` on the client.
- The `react-hooks/set-state-in-effect` rule is disabled in the dialog-heavy files where form fields are intentionally copied from props when a dialog opens, around the store effects that hydrate from / persist to `localStorage`, and on the Sync page where the URL hash is read once on mount.
- `public/sw.js` bumps its cache version (`hisab-vN`) whenever precaching or the app shell changes; older `hisab-*` caches are deleted on activation. RSC payloads live in a separate `hisab-vN-rsc` cache so a flight payload can never be served as a page.
- The app lock is enforced in `AppShell`: while locked, the shell renders `LockScreen` instead of the app, so no ledger component mounts and no amount reaches the DOM. `src/lib/applock.ts` holds the WebAuthn logic; `verify-lock.mjs` drives it with Chrome's virtual platform authenticator.
#   m e r o _ h i s a b 
 
 