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

export function currentState(versions: PlanVersion[], now: Date): State {
  // A week and a day covers a Plan with a single weekday.
  const fast = fastsBetween(versions, now, new Date(now.getTime() + 8 * DAY_MS)).find((f) => f.end > now);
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
