// Statistics on the Fasts: pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
import { fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';
import { addDays, dateOf, dayOf, lastDay, type RamadanPeriod } from './ramadan';

const PERIODS = [7, 30, 365] as const;

/** `days` local calendar days before `now`, at the same time of day (a day lasts 23 or 25 hours across DST). */
const daysBefore = (now: Date, days: number) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());

export type DurationStats = { days: (typeof PERIODS)[number]; count: number; totalMs: number; averageMs: number };

/**
 * The number, total and average duration of the Fasts that are over in the last 7 days, 30 days and year,
 * from their real hours. A Broken Fast counts up to its Broken time and is over then; a Skipped Fast does
 * not count, nor does the Fast in progress. A Fast belongs to the period in which it is over.
 */
export function durationStats(
  versions: PlanVersion[],
  now: Date,
  declared: DeclaredStatus[],
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): DurationStats[] {
  const byStart = new Map(declared.map((d) => [d.fastStart.getTime(), d]));
  // One pass over the longest period serves the shorter ones.
  const done = fastsBetween(versions, daysBefore(now, Math.max(...PERIODS)), now, overrides, ramadan).flatMap((f) => {
    const d = byStart.get(f.plannedStart.getTime());
    if (d?.status === 'skipped') return [];
    const end = d?.status === 'broken' ? d.brokenAt : f.end;
    return end <= now ? [{ end: end.getTime(), ms: end.getTime() - f.start.getTime() }] : [];
  });
  return PERIODS.map((days) => {
    const from = daysBefore(now, days).getTime();
    const inPeriod = done.filter((f) => f.end > from);
    const totalMs = inPeriod.reduce((sum, f) => sum + f.ms, 0);
    return { days, count: inPeriod.length, totalMs, averageMs: inPeriod.length ? totalMs / inPeriod.length : 0 };
  });
}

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
