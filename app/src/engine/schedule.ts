// Scheduling engine: pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
// Times are local wall-clock times, so a Fast keeps its hours across DST changes.

export type Plan = {
  /** Local time at which the Eating window opens. */
  eatingWindowStart: { hour: number; minute: number };
  eatingWindowMinutes: number;
  /** Weekdays (0 = Sunday … 6 = Saturday) with a Fast. A Fast belongs to the day it ends. */
  days: number[];
};

/** A Plan owns every Fast that starts at or after `effectiveFrom`, until the next version takes over. */
export type PlanVersion = { plan: Plan; effectiveFrom: Date };

export type Fast = { start: Date; end: Date };

/** A status the user declared on a Fast, which is identified by its planned start. */
export type DeclaredStatus = { fastStart: Date } & ({ status: 'broken'; brokenAt: Date } | { status: 'skipped' });

export type FastStatus = 'planned' | 'inProgress' | 'completed' | 'broken' | 'skipped';

export const declaredFor = (fast: Fast, declared: DeclaredStatus[]) =>
  declared.find((d) => d.fastStart.getTime() === fast.start.getTime());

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
    const fast = {
      start: new Date(y, m, d - 1, hour, minute + plan.eatingWindowMinutes),
      end: new Date(y, m, d, hour, minute),
    };
    if (fast.start > to) break;
    if (fast.end > from && plan.days.includes(fast.end.getDay())) fasts.push(fast);
  }
  return fasts;
}

/** Every Fast that overlaps [from, to], in chronological order. `versions` is sorted by effectiveFrom. */
export function fastsBetween(versions: PlanVersion[], from: Date, to: Date): Fast[] {
  return versions.flatMap(({ plan, effectiveFrom }, i) => {
    const until = versions[i + 1]?.effectiveFrom;
    return planFasts(plan, from, to).filter((f) => f.start >= effectiveFrom && (!until || f.start < until));
  });
}

/** The Fast in progress, or else the last one that ended. Broken and Skipped Fasts included. */
export function latestStartedFast(versions: PlanVersion[], now: Date): Fast | undefined {
  return fastsBetween(versions, new Date(now.getTime() - 8 * DAY_MS), now)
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
export function currentState(versions: PlanVersion[], now: Date, declared: DeclaredStatus[] = []): State {
  // A week and a day covers a Plan with a single weekday.
  const fast = fastsBetween(versions, now, new Date(now.getTime() + 8 * DAY_MS)).find(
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
export function effectiveFromForNewPlan(allVersions: PlanVersion[], plan: Plan, now: Date): Date {
  const versions = allVersions.filter((v) => v.effectiveFrom <= now);
  if (versions.length === 0) {
    const state = currentState([{ plan, effectiveFrom: new Date(0) }], now);
    return state.kind === 'fasting' ? state.fast.start : now;
  }
  const state = currentState(versions, now);
  return state.kind === 'fasting' ? state.fast.end : now;
}
