import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3101";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await context.newPage();
page.on("console", (m) => console.log("[console]", m.type(), m.text().slice(0, 300)));
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 600)));

await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.waitForTimeout(1500);

const inspect = () => {
  const btn = document.querySelector('button[aria-label="Add transaction"]');
  const fk = Object.keys(btn).find((key) => key.startsWith("__reactFiber$"));
  const chain = [];
  let f = btn[fk];
  while (f) {
    const props = f.memoizedProps;
    const name = f.type?.name ?? f.type?.displayName ?? (typeof f.type === "string" ? f.type : "?");
    if (name === "QuickAddSheet" || (props && "open" in props && "editing" in props)) {
      chain.push({ name, open: props.open, editing: props.editing ?? null, tag: f.tag });
    }
    f = f.return;
  }
  // Also look for any fiber in the whole tree (scan from the root) with a QuickAddSheet key.
  return chain;
};
console.log("lock dbg:", JSON.stringify(await page.evaluate(() => window.__dbgLock)));
console.log("before:", JSON.stringify(await page.evaluate(inspect)));

await page.getByRole("button", { name: "Add expense" }).first().click();
await page.waitForTimeout(700);

const found = await page.evaluate(() => {
  // Walk from document.body's React owner: find any element whose fiber's ancestors include QuickAddSheet.
  const all = [...document.querySelectorAll("*")];
  const hits = [];
  for (const el of all) {
    const fk = Object.keys(el).find((key) => key.startsWith("__reactFiber$"));
    if (!fk) continue;
    let f = el[fk];
    while (f) {
      const name = f.type?.name ?? f.type?.displayName;
      if (name === "QuickAddSheet") {
        hits.push({ el: el.tagName, open: f.memoizedProps?.open });
        break;
      }
      f = f.return;
    }
    if (hits.length > 3) break;
  }
  return hits;
});
console.log("after: elements inside QuickAddSheet component subtree:", JSON.stringify(found));
console.log("dialogs:", await page.locator('[role="dialog"]').count());
// count total elements
console.log("total elements:", await page.evaluate(() => document.querySelectorAll("*").length));
await browser.close();
