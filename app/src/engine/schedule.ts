// Scheduling engine: pure TypeScript, no Expo, React or storage. See GLOSSARY.md for the terms.
// Times are local wall-clock times, so a Fast keeps its hours across DST changes.

export type Plan = {
  /** Local time at which the Eating window opens every day. */
  eatingWindowStart: { hour: number; minute: number };
  eatingWindowMinutes: number;
};

export type Fast = { start: Date; end: Date };

export type State =
  | { kind: 'fasting'; fast: Fast; elapsedMs: number; remainingMs: number }
  | { kind: 'eating'; nextFast: Fast; untilNextFastMs: number };

const DAY_MS = 86_400_000;

/** The Fast that ends when the Eating window of the given local day opens. */
function fastEndingOn(plan: Plan, y: number, m: number, d: number): Fast {
  const { hour, minute } = plan.eatingWindowStart;
  return {
    start: new Date(y, m, d - 1, hour, minute + plan.eatingWindowMinutes),
    end: new Date(y, m, d, hour, minute),
  };
}

/** Every Fast that overlaps [from, to], in chronological order. */
export function fastsBetween(plan: Plan, from: Date, to: Date): Fast[] {
  const fasts: Fast[] = [];
  // One day of margin on each side catches Fasts that straddle the bounds.
  const first = new Date(from.getTime() - DAY_MS);
  for (let i = 0; ; i++) {
    const fast = fastEndingOn(plan, first.getFullYear(), first.getMonth(), first.getDate() + i);
    if (fast.start > to) break;
    if (fast.end > from) fasts.push(fast);
  }
  return fasts;
}

export function currentState(plan: Plan, now: Date): State {
  const [current] = fastsBetween(plan, now, new Date(now.getTime() + DAY_MS)).filter(
    (f) => f.end > now,
  );
  if (current.start <= now) {
    return {
      kind: 'fasting',
      fast: current,
      elapsedMs: now.getTime() - current.start.getTime(),
      remainingMs: current.end.getTime() - now.getTime(),
    };
  }
  return { kind: 'eating', nextFast: current, untilNextFastMs: current.start.getTime() - now.getTime() };
}
