import {
  brokenAtFromClock,
  currentState,
  currentStreak,
  effectiveFromForNewPlan,
  fastAt,
  fastsBetween,
  fastStartingNow,
  latestStartedFast,
  monthDays,
  nearestClock,
  overrideError,
  startAfterPreviousFast,
  statusOf,
  type Plan,
  type PlanVersion,
  type RamadanContext,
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
    expect(state.fast).toMatchObject({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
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
  const fast = { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };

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
    expect(latestStartedFast(omadAlways, at(2026, 3, 3, 10))).toMatchObject({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(latestStartedFast(omadAlways, at(2026, 3, 3, 19, 30))).toMatchObject({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(latestStartedFast([], at(2026, 3, 3))).toBeUndefined();
  });
});

describe('brokenAtFromClock', () => {
  const fast = { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };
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

describe('fastsBetween with an override', () => {
  // Restaurant on 3 March: the Fast ends at 21:00 instead of 19:00, the next one starts at 23:00.
  const override = (plannedStart: Date, start: Date, end: Date) => ({ plannedStart, start, end });
  const overrides = [
    override(at(2026, 3, 2, 20), at(2026, 3, 2, 20), at(2026, 3, 3, 21)),
    override(at(2026, 3, 3, 20), at(2026, 3, 3, 23), at(2026, 3, 4, 19)),
  ];

  it('moves only the overridden Fasts, and the other days do not change', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 5), overrides);

    expect(span(fasts)).toEqual([
      [at(2026, 3, 1, 20), at(2026, 3, 2, 19)],
      [at(2026, 3, 2, 20), at(2026, 3, 3, 21)],
      [at(2026, 3, 3, 23), at(2026, 3, 4, 19)],
      [at(2026, 3, 4, 20), at(2026, 3, 5, 19)],
    ]);
    expect(fasts[2].plannedStart).toEqual(at(2026, 3, 3, 20));
  });
});

describe('overrideError', () => {
  const fast = { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };
  const change = (start: Date, end: Date) => ({ ...fast, start, end });

  it('accepts new hours that keep clear of the other Fasts', () => {
    expect(overrideError(omadAlways, [], change(at(2026, 3, 2, 22), at(2026, 3, 3, 20)))).toBeUndefined();
  });

  it('refuses an overlap with another Fast, with a clear message', () => {
    expect(overrideError(omadAlways, [], change(at(2026, 3, 2, 22), at(2026, 3, 3, 21)))).toBe(
      'Ce Fast chevaucherait celui qui commence mar. 3 mars, 20:00.',
    );
    expect(overrideError(omadAlways, [], change(at(2026, 3, 2, 18), at(2026, 3, 3, 17)))).toBe(
      'Ce Fast chevaucherait celui qui commence dim. 1 mars, 20:00.',
    );
  });

  it('checks against the other overrides too', () => {
    const next = { plannedStart: at(2026, 3, 3, 20), start: at(2026, 3, 3, 23), end: at(2026, 3, 4, 19) };
    expect(overrideError(omadAlways, [next], change(at(2026, 3, 2, 22), at(2026, 3, 3, 21)))).toBeUndefined();
  });

  it('refuses an end that is not after the start', () => {
    expect(overrideError(omadAlways, [], change(at(2026, 3, 3, 8), at(2026, 3, 3, 8)))).toBe(
      'La fin du Fast doit être après son début.',
    );
  });
});

describe('nearestClock', () => {
  it('places a time of day on the day closest to the reference', () => {
    expect(nearestClock(at(2026, 3, 3, 19), { hour: 21, minute: 0 })).toEqual(at(2026, 3, 3, 21));
    expect(nearestClock(at(2026, 3, 3, 20), { hour: 1, minute: 30 })).toEqual(at(2026, 3, 4, 1, 30));
    expect(nearestClock(at(2026, 3, 4, 1), { hour: 22, minute: 0 })).toEqual(at(2026, 3, 3, 22));
  });

  it('keeps the wall-clock time across a DST change', () => {
    expect(nearestClock(at(2026, 3, 28, 22), { hour: 19, minute: 0 })).toEqual(at(2026, 3, 28, 19));
    expect(nearestClock(at(2026, 3, 29, 19), { hour: 21, minute: 0 })).toEqual(at(2026, 3, 29, 21));
  });
});

describe('overrides and the rest of the engine', () => {
  const fast = { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) };
  const extended = { ...fast, end: at(2026, 3, 3, 21) };
  const next = { plannedStart: at(2026, 3, 3, 20), start: at(2026, 3, 3, 23), end: at(2026, 3, 4, 19) };

  it('starts a new Plan after the end of an extended Fast in progress', () => {
    expect(effectiveFromForNewPlan(omadAlways, sixteenEight, at(2026, 3, 3, 8), [extended, next])).toEqual(
      at(2026, 3, 3, 21),
    );
  });

  it('refuses new hours that would leave the time of a Broken Fast outside it', () => {
    const broken = { fastStart: fast.plannedStart, status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };
    expect(overrideError(omadAlways, [], { ...fast, start: at(2026, 3, 3, 10) }, [broken])).toBe(
      "L'heure du Broken (09:00) doit rester dans le Fast.",
    );
  });

  it('refuses a Fast of 24 hours or more', () => {
    expect(overrideError(omadAlways, [next], { ...fast, start: at(2026, 3, 2, 19), end: at(2026, 3, 3, 19) })).toBe(
      'Un Fast dure moins de 24 heures.',
    );
  });

  it('finds a Fast by its planned start, with its new hours', () => {
    expect(fastAt(omadAlways, fast.plannedStart, [extended])).toEqual(extended);
    expect(fastAt(omadAlways, fast.plannedStart, [])).toEqual(fast);
    expect(fastAt(omadAlways, at(2026, 3, 2, 21), [])).toBeUndefined();
  });
});

describe('currentStreak', () => {
  const omadSince = [since(omad, at(2026, 3, 1, 20))]; // first Fast ends 2 March 19:00
  const broken = (d: number) => ({ fastStart: at(2026, 3, d - 1, 20), status: 'broken' as const, brokenAt: at(2026, 3, d, 9) });

  it('counts the Completed Fasts in a row, not the one in progress', () => {
    expect(currentStreak(omadSince, at(2026, 3, 5, 10), [])).toBe(3);
    expect(currentStreak(omadSince, at(2026, 3, 5, 19), [])).toBe(4);
  });

  it('is broken by a Broken or Skipped Fast', () => {
    expect(currentStreak(omadSince, at(2026, 3, 5, 10), [broken(3)])).toBe(1);
    expect(currentStreak(omadSince, at(2026, 3, 5, 10), [{ fastStart: at(2026, 3, 3, 20), status: 'skipped' }])).toBe(0);
    expect(currentStreak(omadSince, at(2026, 3, 5, 10), [broken(5)])).toBe(0);
  });

  it('is not broken by a day without a planned Fast', () => {
    // 2026-03-02 is a Monday. Fasts on Monday, Wednesday and Friday only.
    const mwf = [since({ ...omad, days: [1, 3, 5] }, at(2026, 3, 1, 20))];
    expect(currentStreak(mwf, at(2026, 3, 8), [])).toBe(3);
  });
});

describe('monthDays', () => {
  const omadSince = [since(omad, at(2026, 2, 27, 20))]; // first Fast ends 28 February 19:00

  it('gives each day of the month its Fast, the one that ends that day, with its status', () => {
    const skipped = { fastStart: at(2026, 3, 1, 20), status: 'skipped' as const };
    const days = monthDays(omadSince, 2026, 2, at(2026, 3, 3, 10), [skipped]); // March: month 2

    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ day: 1, status: 'completed', fast: { end: at(2026, 3, 1, 19) } });
    expect(days[1]).toMatchObject({ day: 2, status: 'skipped' });
    expect(days[2]).toMatchObject({ day: 3, status: 'inProgress' });
    expect(days[3]).toMatchObject({ day: 4, status: 'planned' });
  });

  it('has no Fast on the days before the Plan or without a planned Fast', () => {
    const days = monthDays(omadSince, 2026, 1, at(2026, 3, 3), []); // February

    expect(days).toHaveLength(28);
    expect(days[26]).toEqual({ day: 27 });
    expect(days[27]).toMatchObject({ day: 28, status: 'completed' });
  });
});

describe('history over several years (generated data)', () => {
  // 5 years: a new Plan every 2 months, a Broken Fast every 9 days, a changed Fast every 11 days.
  const start = at(2021, 1, 1, 20);
  const versions = Array.from({ length: 30 }, (_, i) =>
    since(i % 2 ? omad : sixteenEight, new Date(2021, i * 2, 1)),
  );
  const fasts = fastsBetween(versions, start, at(2026, 1, 1));
  const declared = fasts
    .filter((_, i) => i % 9 === 0)
    .map((f) => ({ fastStart: f.plannedStart, status: 'broken' as const, brokenAt: f.start }));
  const overrides = fasts.filter((_, i) => i % 11 === 0).map((f) => ({ ...f, start: new Date(f.start.getTime() + 3_600_000) }));
  const now = at(2026, 1, 1);

  it('computes every month and the streak quickly', () => {
    const t0 = performance.now();
    for (let m = 0; m < 60; m++) monthDays(versions, 2021 + Math.floor(m / 12), m % 12, now, declared, overrides);
    currentStreak(versions, now, [], overrides); // the worst case: a streak over the whole history
    const ms = performance.now() - t0;

    expect(fasts.length).toBeGreaterThan(1800);
    expect(currentStreak(versions, now, [], overrides)).toBe(fasts.filter((f) => f.end <= now).length);
    // A budget a slow, shared CI runner holds: a walk that grows with the square of the history would blow it.
    expect(ms).toBeLessThan(1000);
  });
});

describe('history edge cases', () => {
  it('shows a Fast that ends at midnight on the 1st of the month', () => {
    const midnight: Plan = { eatingWindowStart: { hour: 0, minute: 0 }, eatingWindowMinutes: 240, days: EVERY_DAY };
    const days = monthDays([since(midnight, at(2026, 2, 1))], 2026, 2, at(2026, 4, 1), []);

    expect(days[0]).toMatchObject({ day: 1, fast: { end: at(2026, 3, 1) } });
  });

  it('keeps a Fast on the day of its planned end when new hours move it past midnight', () => {
    const late = { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 4, 1) };
    const next = { plannedStart: at(2026, 3, 3, 20), start: at(2026, 3, 4, 2), end: at(2026, 3, 4, 19) };
    const days = monthDays(omadAlways, 2026, 2, at(2026, 4, 1), [], [late, next]);

    expect(days[2]).toMatchObject({ day: 3, fast: late });
    expect(days[3]).toMatchObject({ day: 4, fast: next });
  });

  it('counts the very first Fast of the streak whatever the time', () => {
    // Exactly 30 days after the start of the Plan, with no DST change in between. Fasts end 2 … 31 January.
    const omadSince = [since(omad, at(2026, 1, 1, 20))];
    expect(currentStreak(omadSince, at(2026, 1, 31, 20), [])).toBe(30);
  });
});

describe('Ramadan Fasts', () => {
  // 1447: 18 February → 19 March 2026 (30 days), Eid on 20 March. Imsak 06:00, Iftar 18:30 every day.
  const ramadan: RamadanContext = {
    periods: [{ hijriYear: 1447, start: '2026-02-18', days: 30 }],
    times: (day) => ({
      imsak: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 6),
      iftar: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 30),
    }),
  };

  it('pauses the Plan and makes one Fast a day from Imsak to Iftar', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 4), [], ramadan);

    expect(span(fasts)).toEqual([
      [at(2026, 3, 2, 6), at(2026, 3, 2, 18, 30)],
      [at(2026, 3, 3, 6), at(2026, 3, 3, 18, 30)],
    ]);
    // Its identity is the Ramadan day itself: Imsak moves with the city, the day does not.
    expect(fasts[0]).toMatchObject({ plannedStart: at(2026, 3, 2), ramadan: true });
  });

  it('ends the last Plan Fast at its usual time on the eve, then leaves the night free until Imsak', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 2, 17), at(2026, 2, 18, 12), [], ramadan);

    expect(span(fasts)).toEqual([
      [at(2026, 2, 16, 20), at(2026, 2, 17, 19)],
      [at(2026, 2, 18, 6), at(2026, 2, 18, 18, 30)],
    ]);
  });

  it('has no Fast on Eid, and the Plan resumes the next day at its usual time', () => {
    const fasts = fastsBetween(omadAlways, at(2026, 3, 19), at(2026, 3, 21, 19, 30), [], ramadan);

    expect(span(fasts)).toEqual([
      [at(2026, 3, 19, 6), at(2026, 3, 19, 18, 30)],
      [at(2026, 3, 20, 20), at(2026, 3, 21, 19)],
    ]);
  });

  it('only follows confirmed Ramadan periods', () => {
    expect(span(fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 3), [], { ...ramadan, periods: [] }))).toEqual(
      span(fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 3))),
    );
  });

  it('keeps the status of a Ramadan Fast when the city, and so Imsak, changes', () => {
    const skipped = { fastStart: at(2026, 3, 2), status: 'skipped' as const };
    const elsewhere = { ...ramadan, times: (day: Date) => ({ ...ramadan.times(day), imsak: new Date(ramadan.times(day).imsak.getTime() + 600_000) }) };
    const [fast] = fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 2, 12), [], elsewhere);

    expect(fast.start).toEqual(at(2026, 3, 2, 6, 10));
    expect(statusOf(fast, [skipped], at(2026, 3, 4))).toBe('skipped');
  });

  it('lets a Ramadan Fast be changed, Broken or Skipped like any other', () => {
    const changed = { plannedStart: at(2026, 3, 2), start: at(2026, 3, 2, 5, 45), end: at(2026, 3, 2, 18, 30) };
    const [fast] = fastsBetween(omadAlways, at(2026, 3, 2), at(2026, 3, 2, 12), [changed], ramadan);

    expect(fast).toMatchObject({ start: at(2026, 3, 2, 5, 45), ramadan: true });
    const skipped = { fastStart: at(2026, 3, 2), status: 'skipped' as const };
    expect(currentState(omadAlways, at(2026, 3, 2, 12), [skipped], [], ramadan)).toMatchObject({
      kind: 'eating',
      nextFast: { start: at(2026, 3, 3, 6) },
    });
  });
});

describe('a new Plan whose Fast should already be on', () => {
  // Fasts from 18:00 to 12:00.
  const evening: Plan = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 360, days: EVERY_DAY };

  it('starts with its Fast in progress, right after the previous Fast, when saved during an Eating window', () => {
    // OMAD Eating window 19:00 → 20:00; at 19:30 the new Plan says the Fast began at 18:00.
    const now = at(2026, 11, 28, 19, 30);
    const from = effectiveFromForNewPlan(omadAlways, evening, now);
    const versions = [...omadAlways, since(evening, from)];
    const moved = startAfterPreviousFast(versions, now);

    expect(from).toEqual(at(2026, 11, 28, 18));
    // The previous Fast ended at 19:00: the new one starts then, so they never overlap.
    expect(moved).toEqual({ plannedStart: at(2026, 11, 28, 18), start: at(2026, 11, 28, 19), end: at(2026, 11, 29, 12) });
    expect(currentState(versions, now, [], [moved!])).toMatchObject({ kind: 'fasting', fast: { start: at(2026, 11, 28, 19) } });
    expect(span(fastsBetween(versions, at(2026, 11, 27), now, [moved!]))).toEqual([
      [at(2026, 11, 26, 20), at(2026, 11, 27, 19)],
      [at(2026, 11, 27, 20), at(2026, 11, 28, 19)],
      [at(2026, 11, 28, 19), at(2026, 11, 29, 12)],
    ]);
  });

  it('needs no change when the new Fast starts after the previous one ended', () => {
    // Fasts from 19:30: at 19:45 (OMAD Eating window) the new Fast is on, and began after the OMAD Fast ended at 19:00.
    const late: Plan = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 450, days: EVERY_DAY };
    const now = at(2026, 11, 28, 19, 45);
    const from = effectiveFromForNewPlan(omadAlways, late, now);
    expect(from).toEqual(at(2026, 11, 28, 19, 30));
    expect(startAfterPreviousFast([...omadAlways, since(late, from)], now)).toBeUndefined();
  });

  it('still waits for the end of the Fast in progress, and for the Eating window of the new Plan', () => {
    expect(effectiveFromForNewPlan(omadAlways, evening, at(2026, 11, 28, 8))).toEqual(at(2026, 11, 28, 19));
    expect(effectiveFromForNewPlan(omadAlways, sixteenEight, at(2026, 11, 28, 19, 30))).toEqual(at(2026, 11, 28, 19, 30));
  });
});

describe('fastStartingNow', () => {
  it('starts the next Fast now, during the Eating window, and the user is fasting', () => {
    const now = at(2026, 3, 3, 19, 30); // OMAD Eating window 19:00 → 20:00
    const result = fastStartingNow(omadAlways, now);

    expect(result).toEqual({ override: { plannedStart: at(2026, 3, 3, 20), start: now, end: at(2026, 3, 4, 19) } });
    if ('override' in result) {
      expect(currentState(omadAlways, now, [], [result.override])).toMatchObject({ kind: 'fasting', fast: { start: now } });
    }
  });

  it('refuses with a clear message when there is no Fast to start, or when it would last a day or more', () => {
    expect(fastStartingNow(omadAlways, at(2026, 3, 3, 8))).toEqual({ error: 'Un Fast est déjà en cours.' });
    // Mondays only: on Tuesday the next Fast ends next Monday.
    const mondays = [since({ ...omad, days: [1] }, at(2000, 1, 1))];
    expect(fastStartingNow(mondays, at(2026, 3, 3, 8))).toEqual({ error: 'Le prochain Fast est trop loin pour commencer maintenant.' });
  });
});

describe('the Fast as lived: Broken ends at its time, Skipped did not happen', () => {
  const now = at(2026, 3, 3, 10);
  const broken = { fastStart: at(2026, 3, 2, 20), status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };
  const evening: Plan = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 360, days: EVERY_DAY };

  it('lets the next Fast start now after a Broken one, without counting its planned end', () => {
    // Broken at 18:30 instead of 19:00; at 19:15 the user starts the next Fast.
    const lateBreak = { ...broken, brokenAt: at(2026, 3, 3, 18, 30) };
    const evening = at(2026, 3, 3, 19, 15);
    expect(fastStartingNow(omadAlways, evening, [lateBreak])).toEqual({
      override: { plannedStart: at(2026, 3, 3, 20), start: evening, end: at(2026, 3, 4, 19) },
    });
  });

  it('lets a new Plan take over right away after a Broken Fast, starting its own Fast at the Broken time', () => {
    // Fasts from 06:00: at 10:00, after a Broken at 09:00, the new Plan says the user is fasting.
    const morning: Plan = { eatingWindowStart: { hour: 0, minute: 0 }, eatingWindowMinutes: 360, days: EVERY_DAY };
    const from = effectiveFromForNewPlan(omadAlways, morning, now, [], undefined, [broken]);
    const versions = [...omadAlways, since(morning, from)];

    expect(from).toEqual(at(2026, 3, 3, 6));
    expect(startAfterPreviousFast(versions, now, [], undefined, [broken])).toEqual({
      plannedStart: at(2026, 3, 3, 6),
      start: at(2026, 3, 3, 9),
      end: at(2026, 3, 4, 0),
    });
    expect(effectiveFromForNewPlan(omadAlways, evening, now, [], undefined, [broken])).toEqual(now);
  });

  it('says when the next Fast is too far away to start now', () => {
    const mondays = [since({ ...omad, days: [1] }, at(2000, 1, 1))];
    expect(fastStartingNow(mondays, at(2026, 3, 3, 8))).toEqual({ error: 'Le prochain Fast est trop loin pour commencer maintenant.' });
  });
});
