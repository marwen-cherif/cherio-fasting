// Statistics on the Ramadan Fasts (the manual ones are in fasts.ts): pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
import { fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';
import { addDays, dateOf, dayOf, lastDay, type RamadanPeriod } from './ramadan';

export type RamadanSummary = { period: RamadanPeriod; completed: number; broken: number; skipped: number };

/**
 * The Completed, Broken and Skipped days of each Ramadan period that started, the latest first. A day
 * whose Fast is not over yet, and not declared, is not counted.
 */
export function ramadanSummaries(
  ramadan: RamadanContext,
  now: Date,
  declared: DeclaredStatus[],
  overrides: FastOverride[] = [],
): RamadanSummary[] {
  const byStart = new Map(declared.map((d) => [d.fastStart.getTime(), d.status]));
  return ramadan.periods
    .filter((p) => p.start <= dayOf(now))
    .sort((a, b) => b.hijriYear - a.hijriYear)
    .map((period) => {
      const summary = { period, completed: 0, broken: 0, skipped: 0 };
      // Without a Plan, only the Ramadan Fasts of this one period.
      const range = [dateOf(period.start), dateOf(addDays(lastDay(period), 1))] as const;
      for (const fast of fastsBetween([], ...range, overrides, { ...ramadan, periods: [period] })) {
        const status = byStart.get(fast.plannedStart.getTime()) ?? (fast.end <= now ? 'completed' : undefined);
        if (status) summary[status]++;
      }
      return summary;
    });
}
