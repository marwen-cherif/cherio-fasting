// Scheduling engine: pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
// Times are local wall-clock times, so a Fast keeps its hours across DST changes.
import { clock, dayAndClock } from '../format';

export type Plan = {
  /** Local time at which the Eating window opens. */
  eatingWindowStart: { hour: number; minute: number };
  eatingWindowMinutes: number;
  /** Weekdays (0 = Sunday … 6 = Saturday) with a Fast. A Fast belongs to the day it ends. */
  days: number[];
};

/** A Plan owns every Fast that starts at or after `effectiveFrom`, until the next version takes over. */
export type PlanVersion = { plan: Plan; effectiveFrom: Date };

/** `plannedStart` identifies a Fast, even after its hours were changed. */
export type Fast = { plannedStart: Date; start: Date; end: Date };

/** New hours for one Fast, without changing the Plan. */
export type FastOverride = Fast;

/** A status the user declared on a Fast, which is identified by its planned start. */
export type DeclaredStatus = { fastStart: Date } & ({ status: 'broken'; brokenAt: Date } | { status: 'skipped' });

export type FastStatus = 'planned' | 'inProgress' | 'completed' | 'broken' | 'skipped';

export const declaredFor = (fast: Fast, declared: DeclaredStatus[]) =>
  declared.find((d) => d.fastStart.getTime() === fast.plannedStart.getTime());

/** A Fast is Completed at its planned end unless the user declared it Broken or Skipped. */
export function statusOf(fast: Fast, declared: DeclaredStatus[], now: Date): FastStatus {
  const status = declaredFor(fast, declared)?.status;
  if (status) return status;
  if (fast.end <= now) return 'completed';
  return fast.start <= now ? 'inProgress' : 'planned';
}

export type State =
  | { kind: 'fasting'; fast: Fast; elapsedMs: number; remainingMs: number }
  | { kind: 'eating'; nextFast: Fast; untilNextFastMs: number }
  | { kind: 'none' };

const DAY_MS = 86_400_000;

/** Every Fast of one Plan that overlaps [from, to], in chronological order. */
function planFasts(plan: Plan, from: Date, to: Date): Fast[] {
  const { hour, minute } = plan.eatingWindowStart;
  const fasts: Fast[] = [];
  // One day of margin on each side catches Fasts that straddle the bounds.
  const first = new Date(from.getTime() - DAY_MS);
  for (let i = 0; ; i++) {
    const [y, m, d] = [first.getFullYear(), first.getMonth(), first.getDate() + i];
    const start = new Date(y, m, d - 1, hour, minute + plan.eatingWindowMinutes);
    const fast = { plannedStart: start, start, end: new Date(y, m, d, hour, minute) };
    if (fast.start > to) break;
    if (fast.end > from && plan.days.includes(fast.end.getDay())) fasts.push(fast);
  }
  return fasts;
}

/**
 * Every Fast that overlaps [from, to], in chronological order. `versions` is sorted by effectiveFrom.
 * An override changes the hours of one Fast; the Plan still owns it by its planned start.
 */
export function fastsBetween(versions: PlanVersion[], from: Date, to: Date, overrides: FastOverride[] = []): Fast[] {
  // A day of margin finds the Fasts an override moved into [from, to] (overrides move a Fast by under a day).
  const [wideFrom, wideTo] = [new Date(from.getTime() - DAY_MS), new Date(to.getTime() + DAY_MS)];
  return versions
    .flatMap(({ plan, effectiveFrom }, i) => {
      const until = versions[i + 1]?.effectiveFrom;
      return planFasts(plan, wideFrom, wideTo).filter(
        (f) => f.plannedStart >= effectiveFrom && (!until || f.plannedStart < until),
      );
    })
    .map((f) => overrides.find((o) => sameFast(o, f)) ?? f)
    .filter((f) => f.end > from && f.start <= to);
}

/** A time of day placed on the day that brings it closest to `reference` (so within 12 hours of it). */
export function nearestClock(reference: Date, time: { hour: number; minute: number }): Date {
  const [y, m, d] = [reference.getFullYear(), reference.getMonth(), reference.getDate()];
  return [d - 1, d, d + 1]
    .map((day) => new Date(y, m, day, time.hour, time.minute))
    .reduce((best, c) =>
      Math.abs(c.getTime() - reference.getTime()) < Math.abs(best.getTime() - reference.getTime()) ? c : best,
    );
}

const sameFast = (a: Fast, b: Fast) => a.plannedStart.getTime() === b.plannedStart.getTime();

/** The Fast with this planned start, with its new hours if it has an override. */
export function fastAt(versions: PlanVersion[], plannedStart: Date, overrides: FastOverride[] = []): Fast | undefined {
  const around = [new Date(plannedStart.getTime() - DAY_MS), new Date(plannedStart.getTime() + 2 * DAY_MS)] as const;
  return fastsBetween(versions, ...around, overrides).find((f) => f.plannedStart.getTime() === plannedStart.getTime());
}

/** Why new hours for a Fast are refused, or undefined if they are fine. Two Fasts never overlap. */
export function overrideError(
  versions: PlanVersion[],
  overrides: FastOverride[],
  changed: FastOverride,
  declared: DeclaredStatus[] = [],
): string | undefined {
  if (changed.end <= changed.start) return 'La fin du Fast doit être après son début.';
  // The time of a Broken is entered as a time of day, which needs a Fast shorter than a day.
  if (changed.end.getTime() - changed.start.getTime() >= DAY_MS) return 'Un Fast dure moins de 24 heures.';
  const mine = declaredFor(changed, declared);
  if (mine?.status === 'broken' && (mine.brokenAt < changed.start || mine.brokenAt > changed.end)) {
    return `L'heure du Broken (${clock(mine.brokenAt)}) doit rester dans le Fast.`;
  }
  const others = fastsBetween(versions, changed.start, changed.end, overrides).filter((f) => !sameFast(f, changed));
  const overlap = others.find((f) => f.start < changed.end && f.end > changed.start);
  return overlap && `Ce Fast chevaucherait celui qui commence ${dayAndClock(overlap.start)}.`;
}

export type CalendarDay = { day: number; fast?: Fast; status?: FastStatus };

/**
 * Every day of a month (`month` 0 = January), with the Fast that ends that day and its status. A Fast stays
 * on the day of its planned end when new hours move it past midnight, so a day never has two Fasts.
 */
export function monthDays(
  versions: PlanVersion[],
  year: number,
  month: number,
  now: Date,
  declared: DeclaredStatus[],
  overrides: FastOverride[] = [],
): CalendarDay[] {
  const [first, next] = [new Date(year, month, 1), new Date(year, month + 1, 1)];
  const changed = new Map(overrides.map((o) => [o.plannedStart.getTime(), o]));
  const byDay = new Map(
    fastsBetween(versions, new Date(first.getTime() - DAY_MS), next)
      .filter((planned) => planned.end >= first && planned.end < next)
      .map((planned) => [planned.end.getDate(), changed.get(planned.plannedStart.getTime()) ?? planned]),
  );
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => {
    const fast = byDay.get(i + 1);
    return fast ? { day: i + 1, fast, status: statusOf(fast, declared, now) } : { day: i + 1 };
  });
}

/**
 * The number of Completed Fasts in a row, back from now. A Broken or Skipped Fast ends the streak; a day
 * without a planned Fast does not. The Fast in progress does not count yet, unless it is Broken or Skipped.
 */
export function currentStreak(
  versions: PlanVersion[],
  now: Date,
  declared: DeclaredStatus[],
  overrides: FastOverride[] = [],
): number {
  const first = versions[0]?.effectiveFrom;
  const byStart = new Map(declared.map((d) => [d.fastStart.getTime(), d]));
  let streak = 0;
  // Walks back a month at a time and stops at the first break, so a short streak costs little.
  // Goes a day before the first Plan: new hours can move its first Fast a little earlier.
  for (let to = now; first && to.getTime() > first.getTime() - DAY_MS; to = new Date(to.getTime() - 30 * DAY_MS)) {
    const from = new Date(to.getTime() - 30 * DAY_MS);
    const fasts = fastsBetween(versions, from, to, overrides).filter((f) => f.start > from && f.start <= to);
    for (const fast of fasts.reverse()) {
      if (byStart.has(fast.plannedStart.getTime())) return streak;
      if (fast.end <= now) streak++;
    }
  }
  return streak;
}

/** The Fast in progress, or else the last one that ended. Broken and Skipped Fasts included. */
export function latestStartedFast(versions: PlanVersion[], now: Date, overrides: FastOverride[] = []): Fast | undefined {
  return fastsBetween(versions, new Date(now.getTime() - 8 * DAY_MS), now, overrides)
    .filter((f) => f.start <= now)
    .at(-1);
}

/**
 * The moment a Fast was Broken, from a time of day. A Fast lasts under 24 hours, so the time falls on
 * at most one day of it. Undefined unless it is between the planned start and end, and not in the future.
 */
export function brokenAtFromClock(fast: Fast, time: { hour: number; minute: number }, now: Date): Date | undefined {
  const [y, m, d] = [fast.start.getFullYear(), fast.start.getMonth(), fast.start.getDate()];
  let at = new Date(y, m, d, time.hour, time.minute);
  if (at < fast.start) at = new Date(y, m, d + 1, time.hour, time.minute);
  return at <= fast.end && at <= now ? at : undefined;
}

/** A Broken or Skipped Fast is over, so the state moves on to the next one. */
export function currentState(
  versions: PlanVersion[],
  now: Date,
  declared: DeclaredStatus[] = [],
  overrides: FastOverride[] = [],
): State {
  // A week and a day covers a Plan with a single weekday.
  const fast = fastsBetween(versions, now, new Date(now.getTime() + 8 * DAY_MS), overrides).find(
    (f) => f.end > now && !declaredFor(f, declared),
  );
  if (!fast) return { kind: 'none' };
  if (fast.start <= now) {
    return {
      kind: 'fasting',
      fast,
      elapsedMs: now.getTime() - fast.start.getTime(),
      remainingMs: fast.end.getTime() - now.getTime(),
    };
  }
  return { kind: 'eating', nextFast: fast, untilNextFastMs: fast.start.getTime() - now.getTime() };
}

/**
 * When a Plan saved at `now` takes over. The Fast in progress is never changed: the new Plan starts
 * when it ends. The very first Plan starts with its own Fast in progress, if any.
 * Versions that have not taken effect yet are ignored: the caller replaces them with the new one.
 */
export function effectiveFromForNewPlan(
  allVersions: PlanVersion[],
  plan: Plan,
  now: Date,
  overrides: FastOverride[] = [],
): Date {
  const versions = allVersions.filter((v) => v.effectiveFrom <= now);
  if (versions.length === 0) {
    const state = currentState([{ plan, effectiveFrom: new Date(0) }], now);
    return state.kind === 'fasting' ? state.fast.start : now;
  }
  const state = currentState(versions, now, [], overrides);
  return state.kind === 'fasting' ? state.fast.end : now;
}
