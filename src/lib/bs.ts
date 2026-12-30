// Bikram Sambat (BS) calendar utilities.
// All app dates are stored as BS keys: "YYYY-MM-DD" (e.g. "2083-09-15").
// Conversion uses the month-length table in bs-data.ts, anchored at
// BS 2000-01-01 = AD 1943-04-14. Everything is done in UTC so the host
// machine's timezone can never shift a date by a day.

import {
  BS_END_YEAR,
  BS_MONTH_DAYS,
  BS_START_YEAR,
} from "./bs-data";

export { BS_END_YEAR, BS_START_YEAR };

export interface BsDate {
  y: number;
  /** 1–12 */
  m: number;
  /** 1–31 */
  d: number;
}

export interface AdDate {
  y: number;
  m: number;
  d: number;
}

export const BS_MONTHS_EN = [
  "Baishakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

export const BS_MONTHS_NP = [
  "बैशाख",
  "जेठ",
  "असार",
  "श्रावण",
  "भदौ",
  "असोज",
  "कार्तिक",
  "मंसिर",
  "पुष",
  "माघ",
  "फाल्गुन",
  "चैत",
] as const;

export const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const WEEKDAYS_NP = [
  "आइतबार",
  "सोमबार",
  "मङ्गलबार",
  "बुधबार",
  "बिहीबार",
  "शुक्रबार",
  "शनिबार",
] as const;

export const WEEKDAYS_SHORT_NP = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"] as const;

const MS_PER_DAY = 86_400_000;
const ANCHOR_UTC = Date.UTC(1943, 3, 14); // BS 2000-01-01

const YEAR_DAYS = BS_MONTH_DAYS.map((months) => months.reduce((a, b) => a + b, 0));
const YEAR_OFFSETS: number[] = [];
{
  let total = 0;
  for (const days of YEAR_DAYS) {
    YEAR_OFFSETS.push(total);
    total += days;
  }
}

export function isLeapAdYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInBsMonth(y: number, m: number): number {
  if (y < BS_START_YEAR || y > BS_END_YEAR) return 30;
  return BS_MONTH_DAYS[y - BS_START_YEAR][m - 1] ?? 30;
}

export function daysInBsYear(y: number): number {
  if (y < BS_START_YEAR || y > BS_END_YEAR) return 365;
  return YEAR_DAYS[y - BS_START_YEAR];
}

/** True when y/m/d is a real date in the BS table. */
export function isValidBs(y: number, m: number, d: number): boolean {
  return (
    Number.isInteger(y) &&
    Number.isInteger(m) &&
    Number.isInteger(d) &&
    y >= BS_START_YEAR &&
    y <= BS_END_YEAR &&
    m >= 1 &&
    m <= 12 &&
    d >= 1 &&
    d <= daysInBsMonth(y, m)
  );
}

function bsToUtcMs(y: number, m: number, d: number): number {
  const index = y - BS_START_YEAR;
  if (index < 0 || index >= BS_MONTH_DAYS.length) {
    throw new RangeError(`BS year ${y} is outside ${BS_START_YEAR}–${BS_END_YEAR}`);
  }
  let days = YEAR_OFFSETS[index];
  for (let mm = 1; mm < m; mm++) days += BS_MONTH_DAYS[index][mm - 1];
  days += d - 1;
  return ANCHOR_UTC + days * MS_PER_DAY;
}

/** BS → AD (Gregorian). */
export function bsToAd(y: number, m: number, d: number): AdDate {
  const dt = new Date(bsToUtcMs(y, m, d));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

/** AD (Gregorian) → BS. */
export function adToBs(y: number, m: number, d: number): BsDate {
  const utc = Date.UTC(y, m - 1, d);
  let days = Math.round((utc - ANCHOR_UTC) / MS_PER_DAY);
  if (days < 0) days = 0;
  let index = 0;
  while (index < YEAR_DAYS.length - 1 && days >= YEAR_DAYS[index]) {
    days -= YEAR_DAYS[index];
    index++;
  }
  const months = BS_MONTH_DAYS[index];
  let month = 0;
  while (month < 11 && days >= months[month]) {
    days -= months[month];
    month++;
  }
  return { y: BS_START_YEAR + index, m: month + 1, d: days + 1 };
}

/** Weekday of a BS date, 0 = Sunday … 6 = Saturday. */
export function bsWeekday(y: number, m: number, d: number): number {
  return new Date(bsToUtcMs(y, m, d)).getUTCDay();
}

/** Today's date in Nepal (Asia/Kathmandu), independent of the machine's timezone. */
export function todayInKathmandu(): AdDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day") };
}

export function todayBs(): BsDate {
  const ad = todayInKathmandu();
  return adToBs(ad.y, ad.m, ad.d);
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** BsDate → "2083-09-15". */
export function toBsKey(date: BsDate): string {
  return `${date.y}-${pad2(date.m)}-${pad2(date.d)}`;
}

export function fromBsKey(key: string): BsDate {
  const [y, m, d] = key.split("-").map(Number);
  return { y: y || BS_START_YEAR, m: m || 1, d: d || 1 };
}

export function makeBsKey(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** Clamp a day to the month's length (e.g. when moving months). */
export function clampBsDay(y: number, m: number, d: number): number {
  return Math.min(Math.max(1, d), daysInBsMonth(y, m));
}

export function addBsMonths(y: number, m: number, delta: number): { y: number; m: number } {
  const zero = y * 12 + (m - 1) + delta;
  return { y: Math.floor(zero / 12), m: (zero % 12) + 1 };
}

/** Shift a BS key by whole months, clamping the day. */
export function shiftBsKey(key: string, deltaMonths: number): string {
  const { y, m, d } = fromBsKey(key);
  const next = addBsMonths(y, m, deltaMonths);
  const ny = Math.min(Math.max(next.y, BS_START_YEAR), BS_END_YEAR);
  return makeBsKey(ny, next.m, clampBsDay(ny, next.m, d));
}

/** "2083-09" for the month a key falls in. */
export function bsMonthKey(key: string): string {
  return key.slice(0, 7);
}

export function bsMonthKeyOf(y: number, m: number): string {
  return `${y}-${pad2(m)}`;
}

/** First and last BS key of a month. */
export function bsMonthBounds(y: number, m: number): { start: string; end: string } {
  return {
    start: makeBsKey(y, m, 1),
    end: makeBsKey(y, m, daysInBsMonth(y, m)),
  };
}

/** Compare two BS keys chronologically. */
export function compareBsKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** "Poush 15, 2083" */
export function formatBs(date: BsDate): string {
  return `${BS_MONTHS_EN[date.m - 1]} ${date.d}, ${date.y}`;
}

/** "Poush 15, 2083" from a key. */
export function formatBsKey(key: string): string {
  return formatBs(fromBsKey(key));
}

/** "Poush 2083" */
export function formatBsMonth(y: number, m: number): string {
  return `${BS_MONTHS_EN[m - 1]} ${y}`;
}

/** "15 Poush 2083" */
export function formatBsDayMonth(key: string): string {
  const d = fromBsKey(key);
  return `${d.d} ${BS_MONTHS_EN[d.m - 1]} ${d.y}`;
}

const NP_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"] as const;

/** Replace ASCII digits with Devanagari digits. */
export function toNepaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (ch) => NP_DIGITS[Number(ch)]);
}

/** "पुष १५, २०८३" */
export function formatBsNepali(date: BsDate): string {
  return `${BS_MONTHS_NP[date.m - 1]} ${toNepaliDigits(date.d)}, ${toNepaliDigits(date.y)}`;
}

export function weekdayName(date: BsDate, nepali = false): string {
  const day = bsWeekday(date.y, date.m, date.d);
  return nepali ? WEEKDAYS_NP[day] : WEEKDAYS_EN[day];
}

export function weekdayShort(date: BsDate, nepali = false): string {
  const day = bsWeekday(date.y, date.m, date.d);
  return nepali ? WEEKDAYS_SHORT_NP[day] : WEEKDAYS_EN[day];
}

/** All BS month keys present between two keys (inclusive), newest first. */
export function bsMonthKeysBetween(startKey: string, endKey: string): string[] {
  const a = fromBsKey(startKey);
  const b = fromBsKey(endKey);
  const out: string[] = [];
  let cursor = { y: a.y, m: a.m };
  const end = b.y * 12 + b.m;
  let guard = 0;
  while (cursor.y * 12 + cursor.m <= end && guard++ < 1200) {
    out.push(bsMonthKeyOf(cursor.y, cursor.m));
    cursor = addBsMonths(cursor.y, cursor.m, 1);
  }
  return out.reverse();
}

/** The last `count` BS months ending at the given month, oldest first. */
export function lastBsMonths(y: number, m: number, count: number): { y: number; m: number; key: string; label: string }[] {
  const out: { y: number; m: number; key: string; label: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const c = addBsMonths(y, m, -i);
    if (c.y < BS_START_YEAR) continue;
    out.push({ ...c, key: bsMonthKeyOf(c.y, c.m), label: BS_MONTHS_EN[c.m - 1] });
  }
  return out;
}
