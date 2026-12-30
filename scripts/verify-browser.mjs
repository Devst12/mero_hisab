// End-to-end check of the production build: PWA offline shell, sync round trip,
// privacy mode, and the no-sample-data guarantee. Run against `next start`:
//   node scripts/verify-browser.mjs [baseUrl]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3101";
const results = [];
const check = (ok, name, extra = "") => {
  results.push({ ok, name, extra });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`);
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

async function newPhone(label) {
  const context = await browser.newContext(mobile);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return { context, page, errors, label };
}

async function addTx(page, amount, note) {
  await page.getByRole("button", { name: "Add transaction" }).first().click();
  await page.locator("#tx-amount").fill(amount);
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: /Paid from/i }).click();
  await page.locator("#tx-note").fill(note);
  await page.locator('button[type="submit"][form="quick-tx-form"]').click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.locator('form[id="quick-tx-form"]').waitFor({ state: "detached" });
}

/* ------------------------------------------------------------ 1. PWA + offline */
const A = await newPhone("A");
await A.page.goto(`${BASE}/`, { waitUntil: "load" });

const sw = await A.page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  return { active: Boolean(reg.active), state: reg.active?.state };
});
check(sw.active, "service worker installed and active", sw.state);

await A.page.waitForFunction(
  async () => {
    const key = (await caches.keys()).find((k) => /^hisab-v\d+$/.test(k));
    if (!key) return false;
    const cache = await caches.open(key);
    return (await cache.keys()).length > 25;
  },
  null,
  { timeout: 45000 },
);

const cached = await A.page.evaluate(async () => {
  const key = (await caches.keys()).find((k) => /^hisab-v\d+$/.test(k));
  const cache = await caches.open(key);
  const urls = (await cache.keys()).map((r) => new URL(r.url).pathname);
  return {
    total: urls.length,
    routes: ["/", "/transactions", "/fitness", "/accounts", "/budgets", "/goals", "/reports", "/more", "/sync", "/settings"].filter((r) =>
      urls.includes(r),
    ),
    scripts: urls.filter((u) => u.startsWith("/_next/static/") && u.endsWith(".js")).length,
    fonts: urls.filter((u) => u.endsWith(".woff2")).length,
  };
});
check(cached.routes.length === 10, "all 10 routes precached", `${cached.routes.length}/10, ${cached.scripts} scripts, ${cached.fonts} fonts, ${cached.total} entries`);

await A.page.reload({ waitUntil: "load" });
const controlled = await A.page.evaluate(() => Boolean(navigator.serviceWorker.controller));
check(controlled, "page is controlled by the service worker after reload");

// No sample data anywhere.
const sampleHits = [];
for (const path of ["/", "/settings", "/more", "/transactions"]) {
  await A.page.goto(`${BASE}${path}`, { waitUntil: "load" });
  await A.page.waitForTimeout(300);
  const text = await A.page.locator("body").innerText();
  if (/sample/i.test(text)) sampleHits.push(path);
}
check(sampleHits.length === 0, "no sample-data wording on any screen", sampleHits.join(", "));

// Offline navigations (hard loads of routes never visited in this context).
await A.context.setOffline(true);
await A.page.waitForTimeout(400);

const offlineResults = [];
for (const [path, expect] of [
  ["/budgets", /budgets/i],
  ["/transactions", /activity/i],
  ["/reports", /reports/i],
  ["/", /available to spend/i],
]) {
  try {
    await A.page.goto(`${BASE}${path}`, { waitUntil: "load", timeout: 15000 });
    await A.page.waitForTimeout(500);
    const heading = (await A.page.locator("h1").first().innerText().catch(() => "")) || "";
    const body = await A.page.locator("body").innerText();
    offlineResults.push({ path, ok: expect.test(body) || expect.test(heading), heading: heading.trim(), offlineBanner: /you are offline/i.test(body) });
  } catch (e) {
    offlineResults.push({ path, ok: false, heading: String(e).slice(0, 80), offlineBanner: false });
  }
}
check(
  offlineResults.every((r) => r.ok),
  "routes load from cache with no network",
  offlineResults.map((r) => `${r.path}:${r.ok ? "ok" : "FAIL"}${r.offlineBanner ? "+banner" : ""}`).join(" "),
);
check(offlineResults.every((r) => r.offlineBanner), "offline banner shown while offline");

// Client-side navigation while offline (bottom tab -> More).
await A.page.goto(`${BASE}/`, { waitUntil: "load" });
await A.page.waitForTimeout(400);
let tabOffline = false;
try {
  await A.page.getByRole("link", { name: /more/i }).last().click();
  await A.page.waitForTimeout(1200);
  tabOffline = /install hisab on this phone/i.test(await A.page.locator("body").innerText());
} catch {
  tabOffline = false;
}
check(tabOffline, "bottom-tab navigation works offline");

await A.context.setOffline(false);
await A.page.waitForTimeout(400);

/* -------------------------------------------------------- 2. add + privacy mode */
await A.page.goto(`${BASE}/`, { waitUntil: "load" });
await A.page.waitForTimeout(300);
await addTx(A.page, "450", "Dal bhat test");
await A.page.waitForTimeout(300);
const afterAdd = await A.page.locator("body").innerText();
check(/Dal bhat test/.test(afterAdd), "transaction appears on dashboard after adding");
check(/Rs\.?\s?450/.test(afterAdd), "dashboard shows the Rs. 450 entry");
// The expense quietly moved 5% (Rs. 23) into the hidden Save account.
const savedAfterExpense = await A.page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("hisab.v1") ?? "null");
  const saving = (s?.transactions ?? []).find((t) => t.autoSaveOf);
  return saving ? { amount: saving.amount, type: saving.type } : null;
});
check(savedAfterExpense?.type === "transfer" && savedAfterExpense.amount === 23, "5% of the expense was moved into the hidden Save account", JSON.stringify(savedAfterExpense));

const eye = A.page.getByRole("button", { name: "Hide amounts" }).first();
await eye.click();
await A.page.waitForTimeout(300);
const hiddenBody = await A.page.locator("body").innerText();
const leak = hiddenBody.match(/Rs\.?\s?[\d,]+(?:\.\d+)?/g) ?? [];
check(leak.length === 0, "privacy mode hides every rupee amount on dashboard", leak.slice(0, 3).join(" | "));
await A.page.getByRole("button", { name: "Show amounts" }).first().click();
await A.page.waitForTimeout(200);
check(/Rs\.?\s?450/.test(await A.page.locator("body").innerText()), "amounts come back after toggling privacy off");

// Reload in offline mode should keep the ledger (localStorage).
await A.page.reload({ waitUntil: "load" });
await A.page.waitForTimeout(300);
check(/Dal bhat test/.test(await A.page.locator("body").innerText()), "ledger survives reload");

/* ------------------------------------------------------------- 3. sync round trip */
await A.page.goto(`${BASE}/sync`, { waitUntil: "load" });
await A.page.waitForTimeout(500);
await A.page.getByRole("button", { name: /create sync code/i }).click();
await A.page.locator("#sync-code-out").waitFor({ state: "visible" });
const codeA = (await A.page.locator("#sync-code-out").inputValue()).trim();
check(/^HSB[01]\.[0-9a-f]{8}\.[A-Za-z0-9_-]+$/.test(codeA), "sync code created", `${codeA.slice(0, 14)}… (${codeA.length} chars)`);

// Fresh phone B, empty ledger, opens the sync link (hash form).
const B = await newPhone("B");
await B.page.goto(`${BASE}/sync#c=${codeA}`, { waitUntil: "load" });
await B.page.getByRole("button", { name: /merge into this phone/i }).waitFor({ timeout: 15000 });
const previewB = await B.page.locator("body").innerText();
check(/merging would bring/i.test(previewB) && new RegExp(`${expectedNew} new transactions?`).test(previewB), "incoming link shows a merge preview", (previewB.match(/Merging would bring[^.]*\./) ?? [""])[0].slice(0, 90));
check(/^HSB1\./.test(await B.page.locator("#sync-code-in").inputValue()), "incoming code is pre-filled in the receive box");
check((await B.page.evaluate(() => location.hash)) === "", "sync code is stripped from the address bar after reading");
// A is the sender's ledger: one expense plus the 5% saving Hisab created for it.
const aStored = await A.page.evaluate(() => JSON.parse(localStorage.getItem("hisab.v1") ?? "null"));
const expectedNew = (aStored?.transactions ?? []).length;

await B.page.getByRole("button", { name: /merge into this phone/i }).click();
await B.page.waitForTimeout(600);
const bState = await B.page.evaluate(() => JSON.parse(localStorage.getItem("hisab.v1") ?? "null"));
check(B ? bState?.transactions?.some((t) => t.note === "Dal bhat test") && bState.transactions.filter((t) => t.autoSaveOf).length === 1 : false, "merge imports the transaction into phone B");

// Phone B adds its own entry, sends a code back to A.
await B.page.goto(`${BASE}/`, { waitUntil: "load" });
await B.page.waitForTimeout(300);
await addTx(B.page, "1200", "Didibhai transfer");
await B.page.goto(`${BASE}/sync`, { waitUntil: "load" });
await B.page.waitForTimeout(500);
await B.page.getByRole("button", { name: /create sync code/i }).click();
await B.page.locator("#sync-code-out").waitFor({ state: "visible" });
const codeB = (await B.page.locator("#sync-code-out").inputValue()).trim();

await A.page.waitForTimeout(500);
await A.page.locator("#sync-code-in").fill(codeB);
await A.page.getByRole("button", { name: /check code/i }).click();
await A.page.getByRole("button", { name: /merge into this phone/i }).waitFor({ timeout: 15000 });
const previewA = await A.page.locator("body").innerText();
check(/1 new transaction/i.test(previewA), "phone A preview shows one new transaction from B", (previewA.match(/Merging would bring[^.]*\./) ?? [""])[0].slice(0, 90));
await A.page.getByRole("button", { name: /merge into this phone/i }).click();
await A.page.waitForTimeout(600);
const allA = await A.page.evaluate(() => JSON.parse(localStorage.getItem("hisab.v1") ?? "null"));
const savedA = (allA?.transactions ?? []).filter((t) => !t.autoSaveOf).map((t) => t.note).sort();
check(savedA.length === 2 && savedA.includes("Didibhai transfer") && savedA.includes("Dal bhat test"), "two-way merge keeps both phones' entries on A", savedA.join(" + "));

// Merging the same code again should change nothing.
await A.page.waitForTimeout(500);
await A.page.waitForTimeout(300);
await A.page.locator("#sync-code-in").fill(codeB);
await A.page.getByRole("button", { name: /check code/i }).click();
await A.page.getByRole("button", { name: /merge into this phone/i }).waitFor({ timeout: 15000 });
check(/already has everything/i.test(await A.page.locator("body").innerText()), "re-merging the same code reports nothing new");

// Bad code shows a friendly error.
await A.page.locator("#sync-code-in").fill("HSB1.00000000.abcdef");
await A.page.getByRole("button", { name: /check code/i }).click();
await A.page.waitForTimeout(400);
const errText = await A.page.locator('p[role="alert"]').first().innerText().catch(() => "");
check(errText.length > 0, "corrupt code shows a readable error", errText.slice(0, 70));

// Replace flow on a phone C that already has data.
const C = await newPhone("C");
await C.page.goto(`${BASE}/`, { waitUntil: "load" });
await C.page.waitForTimeout(300);
await addTx(C.page, "99", "Chiya only on C");
await C.page.goto(`${BASE}/sync`, { waitUntil: "load" });
await C.page.waitForTimeout(500);
await C.page.locator("#sync-code-in").fill(codeA);
await C.page.getByRole("button", { name: /check code/i }).click();
await C.page.getByRole("button", { name: /merge into this phone/i }).waitFor({ timeout: 15000 });
await C.page.getByRole("button", { name: /replace this phone/i }).click();
await C.page.getByRole("button", { name: /replace ledger/i }).click();
await C.page.waitForTimeout(600);
const cState = await C.page.evaluate(() => JSON.parse(localStorage.getItem("hisab.v1") ?? "null"));
const cNotes = (cState?.transactions ?? []).filter((t) => !t.autoSaveOf).map((t) => t.note);
check(cNotes.length === 1 && cNotes[0] === "Dal bhat test", "replace swaps C's ledger for the code's ledger", `notes: ${cNotes.join(", ")}`);

/* ------------------------------------------------------------------ 4. console */
const allErrors = [...A.errors, ...B.errors, ...C.errors].filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR/i.test(e));
check(allErrors.length === 0, "no unexpected console errors", allErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exitCode = 1;
