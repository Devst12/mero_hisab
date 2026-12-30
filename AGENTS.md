<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:hisab-notes -->

## Hisab project notes (v2)

- Every date in the UI is Bikram Sambat (BS), never AD. Conversion lives in `src/lib/bs.ts`; the month-length table in `src/lib/bs-data.ts` is verified by `npm run verify:bs` (keep it passing).
- Never seed sample/demo data. `src/lib/defaults.ts` only creates default accounts and categories; `resetAll` keeps `name` / `hideAmounts` and tombstones removed records.
- Phone-first "Pocket Patro" design: bottom tabs + raised Add FAB below `lg:`, sidebar at `lg:`. Tokens/fonts (Khand display, Mukta body) are defined in `src/app/globals.css`; use the semantic color utilities (`paper`, `surface`, `ink`, `brand`, `expense`, `marigold`, `lapis`, …) instead of raw hex.
- PWA: `src/app/manifest.ts`, `public/sw.js` (bump `VERSION` = `hisab-vN` when precache logic changes; RSC payloads go in `hisab-vN-rsc`), `public/offline.html`, `src/components/pwa.tsx`. The service worker is registered only in production builds.
- Sync is serverless and login-free: `src/lib/sync.ts` encodes the ledger as `HSB1.<fnv1a>.<base64url(deflate-raw)>`. Records carry `updatedAt`; deletes add `tombstones` so merges cannot resurrect them. Merge = newer `updatedAt` wins per id; Replace keeps the local `hideAmounts`. Never add auth or a backend call here.
- Verify with `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run verify:bs`, and (against a running `next start`) `node scripts/verify-browser.mjs <url>` with `playwright-core` installed via `--no-save`.
- Tailwind class conflicts: `Button`'s own `inline-flex` beats a passed `hidden`; wrap buttons in a `<div className="hidden sm:block">` instead of adding `hidden` to them. Use `Button` variants (`secondary`, `ghost`, `danger`, `dangerGhost`, `dangerOutline`, `cream`) rather than overriding colors through `className`.

<!-- END:hisab-notes -->

<!-- BEGIN:hisab-applock -->

## Fingerprint app lock (v3)

- `src/lib/applock.ts` — WebAuthn platform authenticator: `enrollFingerprint`, `verifyFingerprint`, lock config in localStorage key `hisab.lock` (never part of `FinState`, never synced), `eraseEverything()`. Requires a secure context (HTTPS or localhost).
- `src/components/app-lock.tsx` — `AppLockProvider` (status: loading | off | locked | unlocked; auto-locks after `LOCK_AFTER_MS` = 60s hidden or bfcache restore), `LockScreen` (only one control: "Unlock with fingerprint"; no PIN/passcode input; "Erase Hisab and start over" deletes data, never unlocks), `LockSplash`.
- `AppShell` returns `LockSplash` / `LockScreen` before rendering any ledger UI while locked. Keep it that way: no ledger component may mount while locked.
- Settings has an `#app-lock` card (turn on / turn off — both require a fingerprint; support message when WebAuthn/platform authenticator is unavailable). More links to `/settings#app-lock`.
- Verify with `node scripts/verify-lock.mjs <url>` (needs `npm i --no-save playwright-core`; uses CDP `WebAuthn.addVirtualAuthenticator` with `isUserVerified` toggled to test failure). It also checks no `input` exists on the lock screen.
- Never add a PIN/passcode/"forgot" fallback to the lock screen — the user explicitly wants fingerprint only; the OS sheet's own device-PIN fallback is outside the app's control and is documented in README.

<!-- END:hisab-applock -->
