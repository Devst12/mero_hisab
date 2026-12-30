import { adToBs, bsToAd, bsWeekday, fromBsKey, toBsKey } from "./bs";
import type { FitnessSession } from "./types";

const DAY_MS = 86_400_000;

/** Monday-start week boundaries, kept in Bikram Sambat keys like the rest of Hisab. */
export function fitnessWeekStart(dateKey: string): string {
  const { y, m, d } = fromBsKey(dateKey);
  const ad = bsToAd(y, m, d);
  const monday = Date.UTC(ad.y, ad.m - 1, ad.d) - ((bsWeekday(y, m, d) + 6) % 7) * DAY_MS;
  const dt = new Date(monday);
  return toBsKey(adToBs(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
}

export function workoutsThisWeek(sessions: readonly FitnessSession[], dateKey: string): FitnessSession[] {
  const start = fitnessWeekStart(dateKey);
  const { y, m, d } = fromBsKey(start);
  const startAd = bsToAd(y, m, d);
  const startMs = Date.UTC(startAd.y, startAd.m - 1, startAd.d);
  return sessions.filter((session) => {
    if (session.missed) return false;
    const date = fromBsKey(session.date);
    const ad = bsToAd(date.y, date.m, date.d);
    const stamp = Date.UTC(ad.y, ad.m - 1, ad.d);
    return stamp >= startMs && stamp < startMs + 7 * DAY_MS;
  });
}

export const FITNESS_FOCUS_LABEL: Record<FitnessSession["focus"], string> = {
  strength: "Strength",
  cardio: "Cardio",
  mobility: "Mobility",
  sport: "Sport",
  other: "Other movement",
};
