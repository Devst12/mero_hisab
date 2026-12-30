// Run with: npx tsx scripts/verify-bs.ts
import assert from "node:assert/strict";
import {
  BS_END_YEAR,
  BS_START_YEAR,
  adToBs,
  bsToAd,
  bsWeekday,
  daysInBsMonth,
  daysInBsYear,
  formatBs,
  formatBsNepali,
  fromBsKey,
  isValidBs,
  makeBsKey,
  shiftBsKey,
  toBsKey,
  toNepaliDigits,
  todayBs,
} from "../src/lib/bs";

let checks = 0;

// 1. Known real-world anchors (published Nepali New Year dates).
const anchors: [number, number, number, number, number, number][] = [
  [2000, 1, 1, 1943, 4, 14],
  [2080, 1, 1, 2023, 4, 14],
  [2081, 1, 1, 2024, 4, 13],
  [2082, 1, 1, 2025, 4, 14],
  [2083, 1, 1, 2026, 4, 14],
  [2083, 9, 15, 2026, 12, 30],
];
for (const [by, bm, bd, ay, am, ad] of anchors) {
  const got = bsToAd(by, bm, bd);
  assert.deepEqual(got, { y: ay, m: am, d: ad }, `bsToAd ${by}-${bm}-${bd}`);
  assert.deepEqual(adToBs(ay, am, ad), { y: by, m: bm, d: bd }, `adToBs ${ay}-${am}-${ad}`);
  checks += 2;
}

// 2. Every BS date round-trips exactly, is monotonic day by day, and weekdays advance by one.
let prevUtc: number | null = null;
let prevWeekday: number | null = null;
let totalDays = 0;
for (let y = BS_START_YEAR; y <= BS_END_YEAR; y++) {
  const yearDays = daysInBsYear(y);
  assert.ok(yearDays === 365 || yearDays === 366, `year ${y} has ${yearDays} days`);
  let sum = 0;
  for (let m = 1; m <= 12; m++) {
    const len = daysInBsMonth(y, m);
    assert.ok(len >= 29 && len <= 32, `month ${y}-${m} length ${len}`);
    sum += len;
    for (let d = 1; d <= len; d++) {
      assert.ok(isValidBs(y, m, d));
      const ad = bsToAd(y, m, d);
      const utc = Date.UTC(ad.y, ad.m - 1, ad.d);
      if (prevUtc !== null) assert.equal(utc - prevUtc, 86_400_000, `gap before ${y}-${m}-${d}`);
      const wd = bsWeekday(y, m, d);
      assert.equal(wd, new Date(utc).getUTCDay());
      if (prevWeekday !== null) assert.equal((prevWeekday + 1) % 7, wd, `weekday step at ${y}-${m}-${d}`);
      assert.deepEqual(adToBs(ad.y, ad.m, ad.d), { y, m, d }, `roundtrip ${y}-${m}-${d}`);
      prevUtc = utc;
      prevWeekday = wd;
      totalDays++;
      checks += 3;
    }
  }
  assert.equal(sum, yearDays, `year ${y} month sum`);
}

// 3. Invalid dates are rejected.
assert.equal(isValidBs(2083, 0, 1), false);
assert.equal(isValidBs(2083, 13, 1), false);
assert.equal(isValidBs(2083, 1, 33), false);
assert.equal(isValidBs(1999, 1, 1), false);
assert.equal(isValidBs(2091, 1, 1), false);

// 4. Formatting helpers.
assert.equal(formatBs({ y: 2083, m: 9, d: 15 }), "Poush 15, 2083");
assert.equal(formatBsNepali({ y: 2083, m: 9, d: 15 }), "पुष १५, २०८३");
assert.equal(toNepaliDigits("2083-09-15"), "२०८३-०९-१५");
assert.equal(toBsKey({ y: 2083, m: 9, d: 5 }), "2083-09-05");
assert.deepEqual(fromBsKey("2083-09-05"), { y: 2083, m: 9, d: 5 });
assert.equal(makeBsKey(2083, 1, 1), "2083-01-01");

// 5. Month shifting clamps the day (e.g. Poush 31 → Magh has fewer days).
assert.equal(shiftBsKey("2083-09-31", 1), `2083-10-${String(Math.min(31, daysInBsMonth(2083, 10))).padStart(2, "0")}`);
assert.equal(shiftBsKey("2083-01-15", -1), "2082-12-15");

// 6. Today (in Nepal) is within the table and matches a sane weekday.
const t = todayBs();
assert.ok(t.y >= 2080 && t.y <= 2085, `today BS ${t.y}`);
assert.ok(isValidBs(t.y, t.m, t.d));

console.log(`OK — ${checks.toLocaleString()} assertions over ${totalDays.toLocaleString()} BS dates (${BS_START_YEAR}–${BS_END_YEAR}).`);
console.log(`Today in Nepal: BS ${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")} (${formatBs(t)}).`);
