import {
  brokenAtFromClock,
  currentState,
  effectiveFromForNewPlan,
  fastsBetween,
  latestStartedFast,
  statusOf,
  type Plan,
  type PlanVersion,
} from './schedule';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const omad: Plan = { eatingWindowStart: { hour: 19, minute: 0 }, eatingWindowMinutes: 60, days: EVERY_DAY };
const sixteenEight: Plan = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 480, days: EVERY_DAY };

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const hours = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3_600_000;
const since = (plan: Plan, effectiveFrom: Date): PlanVersion => ({ plan, effectiveFrom });
const omadAlways = [since(omad, at(2000, 1, 1))];
const span = (fasts: { start: Date; end: Date }[]) => fasts.map((f) => [f.start, f.end]);

describe('fastsBetween', () => {
  it('creates one OMAD Fast per day, from the end of the Eating window to the next one', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 5));

    expect(span(fasts)).toEqual([
      [at(2026, 3, 1, 20), at(2026, 3, 2, 19)],
      [at(2026, 3, 2, 20), at(2026, 3, 3, 19)],
      [at(2026, 3, 3, 20), at(2026, 3, 4, 19)],
      [at(2026, 3, 4, 20), at(2026, 3, 5, 19)],
    ]);
    fasts.forEach((f) => expect(hours(f.start, f.end)).toBe(23));
  });

  it('only creates Fasts on the days of the Plan (a Fast belongs to the day it ends)', () => {
    // 2026-03-02 is a Monday (1). Fast on Monday and Wednesday only.
    const plan = { ...omad, days: [1, 3] };
    const fasts = fastsBetween([since(plan, at(2000, 1, 1))], at(2026, 3, 2), at(2026, 3, 8, 19));

    expect(fasts.map((f) => f.end)).toEqual([at(2026, 3, 2, 19), at(2026, 3, 4, 19)]);
  });

  it('never returns overlapping Fasts', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 1, 1), at(2026, 12, 31));
    for (let i = 1; i < fasts.length; i++) {
      expect(fasts[i].start.getTime()).toBeGreaterThanOrEqual(fasts[i - 1].end.getTime());
    }
  });

  it('keeps wall-clock times across a DST change', () => {
    // Europe/Paris switches to summer time on 2026-03-29 at 02:00.
    const [fast] = fastsBetween(omadAlways, at(2026, 3, 29, 12), at(2026, 3, 29, 13));

    expect(fast.start).toEqual(at(2026, 3, 28, 20));
    expect(fast.end).toEqual(at(2026, 3, 29, 19));
    expect(hours(fast.start, fast.end)).toBe(22);
  });

  it('gives each Fast to the Plan that was in effect when it started', () => {
    // OMAD until the Fast that ends on 3 March 19:00, then 16:8 (Fasts 20:00 -> 12:00).
    const versions = [...omadAlways, since(sixteenEight, at(2026, 3, 3, 19))];
    const fasts = fastsBetween(versions, at(2026, 3, 2), at(2026, 3, 5, 13));

    expect(span(fasts)).toEqual([
      [at(2026, 3, 1, 20), at(2026, 3, 2, 19)],
      [at(2026, 3, 2, 20), at(2026, 3, 3, 19)],
      [at(2026, 3, 3, 20), at(2026, 3, 4, 12)],
      [at(2026, 3, 4, 20), at(2026, 3, 5, 12)],
    ]);
  });
});

describe('effectiveFromForNewPlan', () => {
  it('waits for the end of the Fast in progress, so it is never changed', () => {
    const now = at(2026, 3, 3, 8);
    const from = effectiveFromForNewPlan(omadAlways, sixteenEight, now);

    expect(from).toEqual(at(2026, 3, 3, 19));
    const versions = [...omadAlways, since(sixteenEight, from)];
    expect(currentState(versions, now)).toMatchObject({
      kind: 'fasting',
      fast: { start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) },
    });
  });

  it('takes effect now during an Eating window, leaving past Fasts unchanged', () => {
    const now = at(2026, 3, 3, 19, 30);
    const from = effectiveFromForNewPlan(omadAlways, sixteenEight, now);
    const versions = [...omadAlways, since(sixteenEight, from)];

    expect(from).toEqual(now);
    expect(span(fastsBetween(versions, at(2026, 3, 2), at(2026, 3, 3, 19)))).toEqual(
      span(fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 3, 19))),
    );
    expect(currentState(versions, now)).toMatchObject({ kind: 'eating', nextFast: { start: at(2026, 3, 3, 20) } });
  });

  it('ignores a Plan saved earlier that has not taken effect yet (it gets replaced)', () => {
    const now = at(2026, 3, 3, 8);
    const pending = [...omadAlways, since(sixteenEight, at(2026, 3, 3, 19))];

    expect(effectiveFromForNewPlan(pending, { ...omad, days: [1] }, now)).toEqual(at(2026, 3, 3, 19));
    expect(effectiveFromForNewPlan([since(omad, at(2026, 3, 4))], sixteenEight, now)).toEqual(
      effectiveFromForNewPlan([], sixteenEight, now),
    );
  });

  it('for the first Plan, starts with the Fast already under way so the user is fasting now', () => {
    const now = at(2026, 3, 3, 8);
    const from = effectiveFromForNewPlan([], omad, now);

    expect(from).toEqual(at(2026, 3, 2, 20));
    expect(currentState([since(omad, from)], now)).toMatchObject({ kind: 'fasting' });
    expect(fastsBetween([since(omad, from)], at(2026, 3, 1), now)).toHaveLength(1);
  });
});

describe('currentState', () => {
  it('is fasting with elapsed and remaining time during a Fast', () => {
    const state = currentState(omadAlways, at(2026, 3, 3, 8));

    expect(state.kind).toBe('fasting');
    if (state.kind !== 'fasting') return;
    expect(state.fast).toEqual({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(state.elapsedMs).toBe(12 * 3_600_000);
    expect(state.remainingMs).toBe(11 * 3_600_000);
  });

  it('is eating with time until the next Fast during the Eating window', () => {
    const state = currentState(omadAlways, at(2026, 3, 3, 19, 15));

    expect(state.kind).toBe('eating');
    if (state.kind !== 'eating') return;
    expect(state.nextFast.start).toEqual(at(2026, 3, 3, 20));
    expect(state.untilNextFastMs).toBe(45 * 60_000);
  });

  it('treats the exact end of a Fast as the start of the Eating window', () => {
    expect(currentState(omadAlways, at(2026, 3, 3, 19)).kind).toBe('eating');
    expect(currentState(omadAlways, at(2026, 3, 3, 20)).kind).toBe('fasting');
  });

  it('finds the next Fast several days ahead when the Plan skips days', () => {
    const plan = { ...omad, days: [1] }; // Mondays only
    const state = currentState([since(plan, at(2000, 1, 1))], at(2026, 3, 3, 8)); // Tuesday

    expect(state).toMatchObject({ kind: 'eating', nextFast: { end: at(2026, 3, 9, 19) } });
  });

  it('has no Fast when there is no Plan or no day selected', () => {
    expect(currentState([], at(2026, 3, 3)).kind).toBe('none');
    expect(currentState([since({ ...omad, days: [] }, at(2000, 1, 1))], at(2026, 3, 3)).kind).toBe('none');
  });
});

describe('statusOf', () => {
  const fast = { start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };

  it('is Completed once the planned end has passed with nothing declared', () => {
    expect(statusOf(fast, [], at(2026, 3, 3, 19))).toBe('completed');
    expect(statusOf(fast, [], at(2026, 3, 3, 18))).toBe('inProgress');
    expect(statusOf(fast, [], at(2026, 3, 2, 19))).toBe('planned');
  });

  it('is the declared status when there is one', () => {
    const broken = { fastStart: fast.start, status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };
    const skipped = { fastStart: fast.start, status: 'skipped' as const };

    expect(statusOf(fast, [broken], at(2026, 3, 3, 10))).toBe('broken');
    expect(statusOf(fast, [skipped], at(2026, 3, 4))).toBe('skipped');
    expect(statusOf(fast, [{ ...skipped, fastStart: at(2026, 3, 1, 20) }], at(2026, 3, 4))).toBe('completed');
  });
});

describe('currentState with declared statuses', () => {
  const now = at(2026, 3, 3, 10);
  const broken = { fastStart: at(2026, 3, 2, 20), status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };

  it('is eating until the next Fast once the Fast in progress is Broken or Skipped', () => {
    expect(currentState(omadAlways, now, [broken])).toMatchObject({ kind: 'eating', nextFast: { start: at(2026, 3, 3, 20) } });
    expect(currentState(omadAlways, now, [{ fastStart: broken.fastStart, status: 'skipped' }]).kind).toBe('eating');
  });

  it('is fasting again once the status is withdrawn', () => {
    expect(currentState(omadAlways, now, []).kind).toBe('fasting');
  });
});

describe('latestStartedFast', () => {
  it('is the Fast in progress, or else the last one that ended', () => {
    expect(latestStartedFast(omadAlways, at(2026, 3, 3, 10))).toEqual({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(latestStartedFast(omadAlways, at(2026, 3, 3, 19, 30))).toEqual({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(latestStartedFast([], at(2026, 3, 3))).toBeUndefined();
  });
});

describe('brokenAtFromClock', () => {
  const fast = { start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };
  const late = at(2026, 3, 4);

  it('places the time of day on the right day of the Fast', () => {
    expect(brokenAtFromClock(fast, { hour: 22, minute: 15 }, late)).toEqual(at(2026, 3, 2, 22, 15));
    expect(brokenAtFromClock(fast, { hour: 9, minute: 0 }, late)).toEqual(at(2026, 3, 3, 9));
  });

  it('only accepts a time between the planned start and end of the Fast, and not in the future', () => {
    expect(brokenAtFromClock(fast, { hour: 20, minute: 0 }, late)).toEqual(fast.start);
    expect(brokenAtFromClock(fast, { hour: 19, minute: 0 }, late)).toEqual(fast.end);
    expect(brokenAtFromClock(fast, { hour: 19, minute: 30 }, late)).toBeUndefined();
    expect(brokenAtFromClock(fast, { hour: 9, minute: 0 }, at(2026, 3, 3, 8))).toBeUndefined();
  });
});
