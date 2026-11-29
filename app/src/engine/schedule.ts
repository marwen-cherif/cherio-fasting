// Scheduling engine: pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
// Times are local wall-clock times, so a Fast keeps its hours across DST changes.
import { addDays, dateOf, dayOf, lastDay, type RamadanPeriod } from './ramadan';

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
export type Fast = { plannedStart: Date; start: Date; end: Date; ramadan?: true };

/** New hours for one Fast, without changing the Plan. */
export type FastOverride = Fast;

/** The confirmed Ramadan periods, and the Imsak and Iftar of a day (computed by the app from the position). */
export type RamadanContext = { periods: RamadanPeriod[]; times: (day: Date) => { imsak: Date; iftar: Date } };

/** The new hours of an override, keeping what else the Fast is (a Ramadan Fast stays one). */
const applyOverride = (f: Fast, o?: FastOverride): Fast => (o ? { ...f, start: o.start, end: o.end } : f);

/** A Plan Fast belongs to the day it ends: the Plan has none on a Ramadan day, nor on Eid, the day after. */
const pausedByRamadan = (f: Fast, { periods }: RamadanContext) => {
  const day = dayOf(f.end);
  return periods.some((p) => p.start <= day && day <= addDays(lastDay(p), 1));
};

/**
 * One Fast a day of each confirmed Ramadan period, from Imsak to Iftar, for the days within [from, to]. Its
 * identity is the local midnight of its day: Imsak moves when the city changes, the day does not.
 */
function ramadanFasts({ periods, times }: RamadanContext, from: Date, to: Date): Fast[] {
  const [first, last] = [dayOf(from), dayOf(to)];
  return periods
    .flatMap((p) => Array.from({ length: p.days }, (_, i) => addDays(p.start, i)))
    .filter((day) => first <= day && day <= last)
    .map((day) => {
      const midnight = dateOf(day);
      const { imsak, iftar } = times(midnight);
      return { plannedStart: midnight, start: imsak, end: iftar, ramadan: true as const };
    });
}

/** A status the user declared on a Fast, which is identified by its planned start. */
export type DeclaredStatus = { fastStart: Date } & ({ status: 'broken'; brokenAt: Date } | { status: 'skipped' });

export type FastStatus = 'planned' | 'inProgress' | 'completed' | 'broken' | 'skipped';

export const declaredFor = (fast: Fast, declared: DeclaredStatus[]) =>
  declared.find((d) => d.fastStart.getTime() === fast.plannedStart.getTime());

/** The Fast as it was lived: a Broken one ends at its Broken time, a Skipped one did not happen. */
export function asLived(fast: Fast, declared: DeclaredStatus[]): Fast | undefined {
  const mine = declaredFor(fast, declared);
  if (!mine) return fast;
  return mine.status === 'broken' ? { ...fast, end: mine.brokenAt } : undefined;
}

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
 * An override changes the hours of one Fast; the Plan still owns it by its planned start. During a
 * confirmed Ramadan period the Plan is paused and each day has a Fast from Imsak to Iftar.
 */
export function fastsBetween(
  versions: PlanVersion[],
  from: Date,
  to: Date,
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): Fast[] {
  // A day of margin finds the Fasts an override moved into [from, to] (overrides move a Fast by under a day).
  const [wideFrom, wideTo] = [new Date(from.getTime() - DAY_MS), new Date(to.getTime() + DAY_MS)];
  const fromPlan = versions
    .flatMap(({ plan, effectiveFrom }, i) => {
      const until = versions[i + 1]?.effectiveFrom;
      return planFasts(plan, wideFrom, wideTo).filter(
        (f) => f.plannedStart >= effectiveFrom && (!until || f.plannedStart < until),
      );
    })
    .filter((f) => !ramadan || !pausedByRamadan(f, ramadan));
  return [...fromPlan, ...(ramadan ? ramadanFasts(ramadan, wideFrom, wideTo) : [])]
    .sort((a, b) => a.plannedStart.getTime() - b.plannedStart.getTime())
    .map((f) => applyOverride(f, overrides.find((o) => sameFast(o, f))))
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
export function fastAt(
  versions: PlanVersion[],
  plannedStart: Date,
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): Fast | undefined {
  const around = [new Date(plannedStart.getTime() - DAY_MS), new Date(plannedStart.getTime() + 2 * DAY_MS)] as const;
  return fastsBetween(versions, ...around, overrides, ramadan).find((f) => f.plannedStart.getTime() === plannedStart.getTime());
}

/** Why new hours for a Fast are refused; the app writes the text. */
export type OverrideError =
  | { code: 'endBeforeStart' | 'tooLong' }
  | { code: 'brokenOutside'; brokenAt: Date }
  | { code: 'overlap'; start: Date };
export type StartNowError = OverrideError | { code: 'alreadyFasting' | 'noFast' | 'tooFar' };

/** Why new hours for a Fast are refused, or undefined if they are fine. Two Fasts never overlap. */
export function overrideError(
  versions: PlanVersion[],
  overrides: FastOverride[],
  changed: FastOverride,
  declared: DeclaredStatus[] = [],
  ramadan?: RamadanContext,
): OverrideError | undefined {
  if (changed.end <= changed.start) return { code: 'endBeforeStart' };
  // The time of a Broken is entered as a time of day, which needs a Fast shorter than a day.
  if (changed.end.getTime() - changed.start.getTime() >= DAY_MS) return { code: 'tooLong' };
  const mine = declaredFor(changed, declared);
  if (mine?.status === 'broken' && (mine.brokenAt < changed.start || mine.brokenAt > changed.end)) {
    return { code: 'brokenOutside', brokenAt: mine.brokenAt };
  }
  const others = fastsBetween(versions, changed.start, changed.end, overrides, ramadan)
    .filter((f) => !sameFast(f, changed))
    .flatMap((f) => asLived(f, declared) ?? []);
  const overlap = others.find((f) => f.start < changed.end && f.end > changed.start);
  return overlap && { code: 'overlap', start: overlap.start };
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
  ramadan?: RamadanContext,
): CalendarDay[] {
  const [first, next] = [new Date(year, month, 1), new Date(year, month + 1, 1)];
  const changed = new Map(overrides.map((o) => [o.plannedStart.getTime(), o]));
  const byDay = new Map(
    fastsBetween(versions, new Date(first.getTime() - DAY_MS), next, [], ramadan)
      .filter((planned) => planned.end >= first && planned.end < next)
      .map((planned) => [planned.end.getDate(), applyOverride(planned, changed.get(planned.plannedStart.getTime()))]),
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
  ramadan?: RamadanContext,
): number {
  const first = versions[0]?.effectiveFrom;
  const byStart = new Map(declared.map((d) => [d.fastStart.getTime(), d]));
  let streak = 0;
  // Walks back a month at a time and stops at the first break, so a short streak costs little.
  // Goes a day before the first Plan: new hours can move its first Fast a little earlier.
  for (let to = now; first && to.getTime() > first.getTime() - DAY_MS; to = new Date(to.getTime() - 30 * DAY_MS)) {
    const from = new Date(to.getTime() - 30 * DAY_MS);
    const fasts = fastsBetween(versions, from, to, overrides, ramadan).filter((f) => f.start > from && f.start <= to);
    for (const fast of fasts.reverse()) {
      if (byStart.has(fast.plannedStart.getTime())) return streak;
      if (fast.end <= now) streak++;
    }
  }
  return streak;
}

/** The Fast in progress, or else the last one that ended. Broken and Skipped Fasts included. */
export function latestStartedFast(
  versions: PlanVersion[],
  now: Date,
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): Fast | undefined {
  return fastsBetween(versions, new Date(now.getTime() - 8 * DAY_MS), now, overrides, ramadan)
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
  ramadan?: RamadanContext,
): State {
  // A week and a day covers a Plan with a single weekday.
  const fast = fastsBetween(versions, now, new Date(now.getTime() + 8 * DAY_MS), overrides, ramadan).find(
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
  ramadan?: RamadanContext,
  declared: DeclaredStatus[] = [],
): Date {
  const versions = allVersions.filter((v) => v.effectiveFrom <= now);
  if (versions.length === 0) {
    const state = currentState([{ plan, effectiveFrom: new Date(0) }], now);
    return state.kind === 'fasting' ? state.fast.start : now;
  }
  const state = currentState(versions, now, declared, overrides, ramadan);
  if (state.kind === 'fasting') return state.fast.end;
  // During an Eating window, the new Plan's own Fast may already be on: it takes over from that Fast's
  // planned start, so the Fast is not lost (startAfterPreviousFast keeps it clear of the previous one).
  const own = currentState([{ plan, effectiveFrom: new Date(0) }], now, [], [], ramadan);
  const previous = latestStartedFast(versions, now, overrides, ramadan);
  if (own.kind !== 'fasting' || (previous && previous.plannedStart >= own.fast.plannedStart)) return now;
  return own.fast.plannedStart;
}

/** The next Fast, starting now: for when the user starts fasting before its planned time. Save it as an override. */
export function fastStartingNow(
  versions: PlanVersion[],
  now: Date,
  declared: DeclaredStatus[] = [],
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): { override: FastOverride } | { error: StartNowError } {
  const state = currentState(versions, now, declared, overrides, ramadan);
  if (state.kind === 'fasting') return { error: { code: 'alreadyFasting' } };
  if (state.kind === 'none') return { error: { code: 'noFast' } };
  if (state.nextFast.end.getTime() - now.getTime() >= DAY_MS) {
    return { error: { code: 'tooFar' } };
  }
  const override = { plannedStart: state.nextFast.plannedStart, start: now, end: state.nextFast.end };
  const error = overrideError(versions, overrides, override, declared, ramadan);
  return error ? { error } : { override };
}

/**
 * The Fast in progress, moved to start when the previous Fast ended, when they overlap. That happens
 * when a new Plan takes over with a Fast already on (effectiveFromForNewPlan): save it as an override.
 */
export function startAfterPreviousFast(
  versions: PlanVersion[],
  now: Date,
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
  declared: DeclaredStatus[] = [],
): FastOverride | undefined {
  // Two days back reach the previous Fast: a Fast lasts under a day.
  const started = fastsBetween(versions, new Date(now.getTime() - 2 * DAY_MS), now, overrides, ramadan)
    .filter((f) => f.start <= now)
    .flatMap((f) => asLived(f, declared) ?? []);
  const [previous, current] = started.slice(-2);
  if (!previous || !current || current.end <= now || previous.end <= current.start) return undefined;
  return { plannedStart: current.plannedStart, start: previous.end, end: current.end };
}
