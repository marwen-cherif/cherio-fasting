import { addDays, dateOf, dayOf } from './ramadan';
import { HOUR_MS } from './stages';
import { asLived, fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';

/** A Fast started and stopped by hand. No end: it is in progress. */
export type ManualFast = { id: string; start: Date; end?: Date };
export type EndedFast = ManualFast & { end: Date };

export type FastError =
  | { code: 'startInFuture' | 'endBeforeStart' | 'endInFuture' | 'alreadyFasting' }
  | { code: 'overlap'; start: Date };

const endOf = (f: ManualFast) => f.end?.getTime() ?? Infinity;

/** Why a Fast cannot be saved as it is among the others, or undefined if it can. */
export function fastError(fasts: ManualFast[], changed: ManualFast, now: Date): FastError | undefined {
  if (changed.start > now) return { code: 'startInFuture' };
  if (changed.end && changed.end <= changed.start) return { code: 'endBeforeStart' };
  if (changed.end && changed.end > now) return { code: 'endInFuture' };
  const others = fasts.filter((f) => f.id !== changed.id);
  if (!changed.end && others.some((f) => !f.end)) return { code: 'alreadyFasting' };
  const overlap = others.find((f) => f.start.getTime() < endOf(changed) && endOf(f) > changed.start.getTime());
  return overlap && { code: 'overlap', start: overlap.start };
}

export type HomeState = { kind: 'none' } | { kind: 'eating'; last: EndedFast } | { kind: 'fasting'; fast: ManualFast };

/** What the home screen shows: the Fast in progress, or else the time since the last one ended. */
export function homeState(fasts: ManualFast[], now: Date): HomeState {
  const current = fasts.find((f) => !f.end && f.start <= now);
  if (current) return { kind: 'fasting', fast: current };
  const last = ended(fasts).at(-1);
  return last ? { kind: 'eating', last } : { kind: 'none' };
}

/** The default hours of a forgotten Fast added on `day`: 16 h ending at noon, or now if that is earlier. */
export function forgottenHours(day: string | undefined, now: Date): { start: Date; end: Date } {
  const noon = day ? new Date(dateOf(day).getTime() + 12 * HOUR_MS) : now;
  const end = noon < now ? noon : now;
  return { start: new Date(end.getTime() - 16 * HOUR_MS), end };
}

/** The ended Fasts, oldest first. */
export const ended = (fasts: ManualFast[]): EndedFast[] =>
  fasts.filter((f): f is EndedFast => !!f.end).sort((a, b) => a.end.getTime() - b.end.getTime());

const lengthOf = (f: EndedFast) => f.end.getTime() - f.start.getTime();

/** The fasting time of each day ('YYYY-MM-DD', local), in ms. A Fast counts in full for the day it ends. */
export function hoursByDay(fasts: ManualFast[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const f of ended(fasts)) days.set(dayOf(f.end), (days.get(dayOf(f.end)) ?? 0) + lengthOf(f));
  return days;
}

/** The Streak (days in a row reaching the goal, back from today, or yesterday while today has not), and the best one. */
export function streaks(fasts: ManualFast[], goalHours: number, now: Date): { current: number; best: number } {
  const reached = new Set([...hoursByDay(fasts)].filter(([, ms]) => ms >= goalHours * HOUR_MS).map(([day]) => day));
  const runFrom = (day: string) => {
    let n = 0;
    while (reached.has(addDays(day, -n))) n++;
    return n;
  };
  const today = dayOf(now);
  const current = runFrom(reached.has(today) ? today : addDays(today, -1));
  // A run is counted from its last day only.
  const best = Math.max(0, ...[...reached].filter((d) => !reached.has(addDays(d, 1))).map(runFrom));
  return { current, best };
}

/** The day a just-stopped Fast counts for: its fasting time, and whether this Fast made it reach the goal. */
export function finished(fasts: ManualFast[], stopped: EndedFast, goalHours: number) {
  const goalMs = goalHours * HOUR_MS;
  const dayMs = hoursByDay(fasts).get(dayOf(stopped.end)) ?? 0;
  const reached = dayMs >= goalMs;
  return { dayMs, reached, celebrate: reached && dayMs - lengthOf(stopped) < goalMs, missingMs: Math.max(0, goalMs - dayMs) };
}

/** How "Fast complete" greets a stop: animated, shown in its final state when the phone reduces motion, or not at all. */
export const celebration = (celebrate: boolean, reduceMotion: boolean) => (!celebrate ? 'none' : reduceMotion ? 'still' : 'animated');

export type Period = 7 | 30 | 'all';

/**
 * The figures of the Stats over today and the days before it. Bars: one per day over 7 days, else one per
 * week back from today (the oldest may be shorter), with the fasting time per day of that week.
 */
export function periodStats(fasts: ManualFast[], period: Period, goalHours: number, now: Date) {
  const today = dayOf(now);
  const first = ended(fasts)[0];
  const from = period === 'all' ? (first ? dayOf(first.end) : today) : addDays(today, 1 - period);
  const all = Array.from({ length: Math.max(1, (Date.parse(today) - Date.parse(from)) / 86_400_000 + 1) }, (_, i) => addDays(from, i));
  const inPeriod = ended(fasts).filter((f) => dayOf(f.end) >= from && dayOf(f.end) <= today);
  const byDay = hoursByDay(inPeriod);
  const totalMs = inPeriod.reduce((sum, f) => sum + lengthOf(f), 0);
  const weeks: string[][] = [];
  for (let end = all.length; end > 0; end -= 7) weeks.unshift(all.slice(Math.max(0, end - 7), end));
  const bars =
    period === 7
      ? all.map((day) => ({ day, ms: byDay.get(day) ?? 0 }))
      : weeks.map((w) => ({ day: w[0], ms: w.reduce((sum, d) => sum + (byDay.get(d) ?? 0), 0) / w.length }));
  return {
    count: inPeriod.length,
    totalMs,
    averageMs: inPeriod.length ? totalMs / inPeriod.length : 0,
    longest: inPeriod.reduce<EndedFast | undefined>((a, f) => (!a || lengthOf(f) > lengthOf(a) ? f : a), undefined),
    goalDays: all.filter((d) => (byDay.get(d) ?? 0) >= goalHours * HOUR_MS).length,
    days: all.length,
    bars,
  };
}

/**
 * The Fasts the old Plan produced, as they were lived, to copy once into manual Fasts (design.md, D3, D4).
 * Ids come from the planned start, so two phones copying the same Fast write the same record.
 */
export function fromPlanHistory(
  versions: PlanVersion[],
  overrides: FastOverride[],
  declared: DeclaredStatus[],
  now: Date,
  ramadan?: RamadanContext,
): ManualFast[] {
  const starts = [versions[0]?.effectiveFrom, ...(ramadan?.periods ?? []).map((p) => new Date(p.start))].filter((d): d is Date => !!d);
  if (!starts.length) return [];
  const from = new Date(Math.min(...starts.map((d) => d.getTime())) - 2 * 86_400_000);
  return fastsBetween(versions, from, now, overrides, ramadan)
    .filter((f) => f.start <= now)
    .flatMap((f) => {
      const lived = asLived(f, declared);
      if (!lived) return [];
      const id = `plan-${f.plannedStart.getTime()}`;
      return [lived.end <= now ? { id, start: lived.start, end: lived.end } : { id, start: lived.start }];
    });
}
