// Checks the fingerprint app lock against the production build using Chrome's
// virtual platform authenticator (no real sensor needed). Run against `next start`:
//   node scripts/verify-lock.mjs [baseUrl]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3101";
const results = [];
const check = (ok, name, extra = "") => {
  results.push({ ok, name, extra });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`);
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));

// Virtual fingerprint sensor attached to the browser context.
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: {
    protocol: "ctap2",
    ctap2Version: "ctap2_1",
    transport: "internal",
    hasResidentKey: true,
    hasUserVerification: true,
    isUserVerified: true,
    automaticPresenceSimulation: true,
  },
});
const setVerified = (isUserVerified) => cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified });

const body = () => page.locator("body").innerText();
const readLock = () => page.evaluate(() => localStorage.getItem("hisab.lock"));
const readLedger = () => page.evaluate(() => JSON.parse(localStorage.getItem("hisab.v1") ?? "null"));

async function addTx(note) {
  await page.getByRole("button", { name: "Add transaction" }).first().click();
  await page.locator("#tx-amount").fill("450");
  await page.getByRole("radio").first().click();
  await page.locator("#tx-note").fill(note);
  await page.locator('button[type="submit"][form="tx-form"]').click();
  await page.locator('form[id="tx-form"]').waitFor({ state: "detached" });
}

/* --------------------------------------------------------------- 1. setup */
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForTimeout(700);
await addTx("Dal bhat secret");
await page.waitForTimeout(400);
check(/Dal bhat secret/.test(await body()), "ledger has a transaction before locking");

await page.goto(`${BASE}/settings`, { waitUntil: "load" });
await page.waitForTimeout(800);
const supported = await page.evaluate(async () => {
  if (!window.isSecureContext) return "insecure";
  if (typeof PublicKeyCredential === "undefined") return "no-webauthn";
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
});
check(supported === true, "platform authenticator detected (secure context + WebAuthn)", String(supported));

const turnOn = page.getByRole("button", { name: /turn on fingerprint lock/i });
check((await turnOn.count()) === 1, "Settings shows the App lock card with a turn-on button");
await turnOn.click();
await page.locator("#app-lock").getByText("Fingerprint lock is on").waitFor({ timeout: 20000 });
const cfg = JSON.parse((await readLock()) ?? "null");
check(Boolean(cfg?.credentialId) && cfg.v === 1, "lock credential enrolled and saved", `credential ${String(cfg?.credentialId).slice(0, 10)}…`);
check(/Fingerprint lock is on/.test(await body()), "Settings reports the lock as on");

/* ------------------------------------------------------- 2. locked on open */
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.getByRole("heading", { name: "Hisab is locked" }).waitFor({ timeout: 15000 });
const lockedText = await body();
check(true, "reloading the app shows the lock screen");
check(!/Dal bhat secret/.test(lockedText) && !/Total balance/i.test(lockedText) && !/Rs\./.test(lockedText), "no ledger data or amounts are rendered while locked");
check((await page.locator("input, select, textarea").count()) === 0, "lock screen has no PIN / passcode / text input at all");
check((await page.locator("nav").count()) === 0, "bottom navigation and sidebar are not rendered while locked");
check(/No PIN\. No passcode\. No other way in\./.test(lockedText), "lock screen states there is no fallback");

/* ----------------------------------------------- 3. failed fingerprint only */
await setVerified(false);
await page.getByRole("button", { name: /unlock with fingerprint/i }).click();
await page.locator('main [role="alert"]').waitFor({ timeout: 15000 });
const failText = await page.locator('main [role="alert"]').innerText();
check(/fingerprint/i.test(failText), "a rejected fingerprint shows an error and stays locked", failText.replace(/\s+/g, " ").slice(0, 80));
check(/Hisab is locked/.test(await body()) && !/Dal bhat secret/.test(await body()), "still locked after a failed fingerprint");
check((await page.locator("input").count()) === 0, "no fallback input appears after a failed fingerprint");

/* ------------------------------------------------------ 4. good fingerprint */
await setVerified(true);
await page.getByRole("button", { name: /unlock with fingerprint/i }).click();
await page.getByText("Total balance").first().waitFor({ timeout: 15000 });
check(/Dal bhat secret/.test(await body()), "matching fingerprint unlocks and shows the ledger");

/* ------------------------------------------------------------- 5. auto-lock */
await page.evaluate(() => {
  const realNow = Date.now;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  Date.now = () => realNow() + 61_000;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  document.dispatchEvent(new Event("visibilitychange"));
});
await page.getByRole("heading", { name: "Hisab is locked" }).waitFor({ timeout: 5000 });
check(!/Dal bhat secret/.test(await body()), "app locks itself after a minute in the background");
await page.reload({ waitUntil: "load" });
await page.getByRole("heading", { name: "Hisab is locked" }).waitFor({ timeout: 15000 });

/* ---------------------------------------------------- 6. turning lock off */
await setVerified(true);
await page.getByRole("button", { name: /unlock with fingerprint/i }).click();
await page.getByText("Total balance").first().waitFor({ timeout: 15000 });
// In-app navigation keeps the session unlocked (a full reload would lock again).
await page.getByRole("link", { name: /^More$/ }).click();
await page.waitForTimeout(500);
await page.getByRole("link", { name: /^App lock/ }).first().click();
await page.locator("#app-lock").getByText("Fingerprint lock is on").waitFor({ timeout: 10000 });
check(/Fingerprint lock is on/.test(await body()), "More links to the App lock card and it reflects the lock state");
await page.getByRole("button", { name: /turn off lock/i }).click();
await page.locator("#app-lock").getByText("Fingerprint lock is off").waitFor({ timeout: 20000 });
check((await readLock()) === null, "turning the lock off (after a fingerprint check) removes the credential");
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForTimeout(600);
check(!/Hisab is locked/.test(await body()) && /Dal bhat secret/.test(await body()), "with the lock off the app opens straight to the ledger");

/* ------------------------------------------------------------ 7. erase path */
await page.goto(`${BASE}/settings`, { waitUntil: "load" });
await page.waitForTimeout(800);
await page.getByRole("button", { name: /turn on fingerprint lock/i }).click();
await page.locator("#app-lock").getByText("Fingerprint lock is on").waitFor({ timeout: 20000 });
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.getByRole("heading", { name: "Hisab is locked" }).waitFor({ timeout: 15000 });
await setVerified(false);
await page.getByRole("button", { name: /erase hisab and start over/i }).click();
await page.getByRole("button", { name: /erase everything/i }).click();
await page.getByRole("heading", { name: /Start with one entry/i }).waitFor({ timeout: 15000 });
const afterErase = await readLedger();
check((await readLock()) === null, "erase removes the lock");
check(afterErase !== null && afterErase.transactions.length === 0 && !/Dal bhat secret/.test(await body()), "erase deletes the ledger instead of unlocking it");
check(!/Hisab is locked/.test(await body()), "after erasing, Hisab opens fresh with no lock");

/* --------------------------------------------------------- 8. More page row */
await page.goto(`${BASE}/more`, { waitUntil: "load" });
await page.waitForTimeout(600);
check(/App lock/i.test(await body()) && /Unlock Hisab with your fingerprint/i.test(await body()), "More shows the App lock shortcut");

const realErrors = errors.filter((e) => !/Failed to load resource|net::ERR/i.test(e));
check(realErrors.length === 0, "no unexpected console errors", realErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exitCode = 1;
