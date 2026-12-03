import type { PlanVersion, RamadanContext } from './schedule';
import { celebration, finished, fastError, forgottenHours, fromPlanHistory, homeState, hoursByDay, periodStats, streaks, type EndedFast, type ManualFast } from './fasts';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js). Monday 30 November 2026.
const at = (d: number, h = 0, mi = 0, s = 0) => new Date(2026, 10, d, h, mi, s);
const fast = (id: string, start: Date, end?: Date): ManualFast => ({ id, start, end });

describe('fastError', () => {
  const now = at(30, 21);

  it('accepts a fast started now, or earlier, with nothing else recorded', () => {
    expect(fastError([], fast('a', now), now)).toBeUndefined();
    expect(fastError([], fast('a', at(30, 19, 30)), now)).toBeUndefined();
  });

  it('refuses a start in the future', () => {
    expect(fastError([], fast('a', at(30, 22)), now)).toEqual({ code: 'startInFuture' });
  });

  it('refuses an end before or at the start', () => {
    expect(fastError([], fast('a', at(30, 20), at(30, 19)), now)).toEqual({ code: 'endBeforeStart' });
    expect(fastError([], fast('a', at(30, 20), at(30, 20)), now)).toEqual({ code: 'endBeforeStart' });
  });

  it('refuses an end later than now', () => {
    expect(fastError([], fast('a', at(30, 8), at(30, 21, 1)), now)).toEqual({ code: 'endInFuture' });
    expect(fastError([], fast('a', at(30, 8), now), now)).toBeUndefined();
  });

  it('refuses a start before the end of the previous fast', () => {
    const previous = fast('p', at(29, 20), at(30, 12));
    expect(fastError([previous], fast('a', at(30, 11)), now)).toEqual({ code: 'overlap', start: previous.start });
    expect(fastError([previous], fast('a', at(30, 12)), now)).toBeUndefined();
  });

  it('refuses a fast that overlaps another one', () => {
    const monday = fast('m', at(23, 19, 10), at(24, 18, 15));
    expect(fastError([monday], fast('a', at(24, 8), at(24, 20)), now)).toEqual({ code: 'overlap', start: monday.start });
  });

  it('refuses a second fast in progress, and a forgotten fast inside the one in progress', () => {
    const current = fast('c', at(30, 8));
    expect(fastError([current], fast('a', at(30, 20)), now)).toEqual({ code: 'alreadyFasting' });
    expect(fastError([current], fast('a', at(30, 9), at(30, 10)), now)).toEqual({ code: 'overlap', start: current.start });
  });

  it('checks a fast against the others only, so it can be moved', () => {
    const current = fast('c', at(30, 20));
    expect(fastError([current], { ...current, start: at(30, 19) }, now)).toBeUndefined();
  });
});

describe('homeState', () => {
  it('has no fast on first launch', () => {
    expect(homeState([], at(30, 12))).toEqual({ kind: 'none' });
  });

  it('is in the eating window since the end of the last fast', () => {
    const older = fast('o', at(28, 20), at(29, 12));
    const last = fast('l', at(29, 20), at(30, 12, 42));
    expect(homeState([last, older], at(30, 15, 54))).toEqual({ kind: 'eating', last });
  });

  it('is fasting since the start of the fast in progress', () => {
    const current = fast('c', at(29, 20));
    expect(homeState([fast('o', at(28, 20), at(29, 12)), current], at(30, 12, 42, 7))).toEqual({ kind: 'fasting', fast: current });
  });

  it('goes back to the eating window after a stop at a past time', () => {
    const stopped = fast('c', at(29, 20), at(30, 11, 30));
    expect(homeState([stopped], at(30, 12, 42))).toEqual({ kind: 'eating', last: stopped });
  });
});

const H = 3_600_000;
const M = 60_000;
// A fast of `hours` ending on day `d` of November at 12:00.
const endingOn = (d: number, hours: number, minutes = 0): EndedFast => ({ id: `d${d}-${hours}`, start: new Date(at(d, 12).getTime() - hours * H - minutes * M), end: at(d, 12) });

describe('hoursByDay', () => {
  it('counts a fast across midnight for the day it ends only', () => {
    const days = hoursByDay([fast('a', at(29, 19, 10), at(30, 18, 15))]);
    expect(days.get('2026-11-30')).toBe(23 * H + 5 * M);
    expect(days.has('2026-11-29')).toBe(false);
  });

  it('counts a forgotten fast once added, and nothing once deleted', () => {
    const others = [fast('m', at(20, 20), at(21, 12))];
    const forgotten = fast('f', at(22, 19, 10), at(23, 18, 15));
    expect(fastError(others, forgotten, at(30, 12))).toBeUndefined();
    expect(hoursByDay([...others, forgotten]).get('2026-11-23')).toBe(23 * H + 5 * M);
    expect(hoursByDay(others).has('2026-11-23')).toBe(false);
  });

  it('adds up two fasts ending the same day, and leaves out the fast in progress', () => {
    const days = hoursByDay([fast('a', at(24, 0), at(24, 10)), fast('b', at(24, 11), at(24, 18)), fast('c', at(24, 20))]);
    expect([...days]).toEqual([['2026-11-24', 17 * H]]);
  });
});

describe('streaks', () => {
  const sixDays = [24, 25, 26, 27, 28, 29].map((d) => endingOn(d, 16));

  it('starts from yesterday while today has not reached the goal yet', () => {
    expect(streaks(sixDays, 16, at(30, 9))).toEqual({ current: 6, best: 6 });
  });

  it('counts today once it reaches the goal', () => {
    expect(streaks([...sixDays, endingOn(30, 16, 42)], 16, at(30, 13))).toEqual({ current: 7, best: 7 });
  });

  it('breaks on a missed day, and keeps the best streak', () => {
    const fasts = [endingOn(20, 18), endingOn(21, 18), endingOn(22, 18), endingOn(28, 12), endingOn(29, 17)];
    expect(streaks(fasts, 16, at(30, 9))).toEqual({ current: 1, best: 3 });
  });

  it('follows the goal', () => {
    expect(streaks([endingOn(29, 17)], 18, at(30, 9))).toEqual({ current: 0, best: 0 });
  });
});

describe('finished', () => {
  it('celebrates a fast that makes the day reach the goal', () => {
    const f = endingOn(30, 16, 42);
    expect(finished([f], f, 16)).toEqual({ dayMs: 16 * H + 42 * M, reached: true, celebrate: true, missingMs: 0 });
  });

  it('says how much is missing under the goal, without celebrating', () => {
    const f = endingOn(30, 12, 10);
    expect(finished([f], f, 16)).toEqual({ dayMs: 12 * H + 10 * M, reached: false, celebrate: false, missingMs: 3 * H + 50 * M });
  });

  it('does not celebrate again a day that had already reached the goal', () => {
    const morning = fast('m', at(29, 14), at(30, 8));
    const f = { id: 'f', start: at(30, 9), end: at(30, 12) };
    expect(finished([morning, f], f, 16)).toMatchObject({ reached: true, celebrate: false });
  });
});

describe('celebration', () => {
  it('plays once the goal is reached, still when the phone reduces motion, and not under the goal', () => {
    expect(celebration(true, false)).toBe('animated');
    expect(celebration(true, true)).toBe('still');
    expect(celebration(false, false)).toBe('none');
  });
});

describe('a fast of several days', () => {
  const long = fast('l', at(25, 8), at(30, 10));

  it('is valid, counts in full for the day it ends, and in the stats', () => {
    expect(fastError([], long, at(30, 12))).toBeUndefined();
    expect(hoursByDay([long]).get('2026-11-30')).toBe(5 * 24 * H + 2 * H);
    expect(periodStats([long], 7, 16, at(30, 12))).toMatchObject({ count: 1, totalMs: 122 * H, goalDays: 1, longest: long });
  });
});

describe('periodStats', () => {
  // 24 to 30 November, one day without a fast.
  const week = [endingOn(24, 16), endingOn(25, 17), endingOn(26, 18), endingOn(28, 16), endingOn(29, 17), fast('x', at(29, 19, 10), at(30, 18, 15))];
  const now = at(30, 20);

  it('gives the figures of the last 7 days', () => {
    const s = periodStats(week, 7, 16, now);
    expect(s).toMatchObject({ count: 6, totalMs: 107 * H + 5 * M, goalDays: 6, days: 7 });
    expect(Math.round(s.averageMs / M)).toBe(17 * 60 + 51);
    expect(s.longest).toBe(week[5]);
    expect(s.bars.map((b) => [b.day, b.ms / H])).toEqual([
      ['2026-11-24', 16],
      ['2026-11-25', 17],
      ['2026-11-26', 18],
      ['2026-11-27', 0],
      ['2026-11-28', 16],
      ['2026-11-29', 17],
      ['2026-11-30', 23 + 5 / 60],
    ]);
  });

  it('leaves out what ended before the period', () => {
    expect(periodStats(week, 7, 16, at(31 + 6, 20))).toMatchObject({ count: 0, totalMs: 0, longest: undefined });
  });

  it('groups 30 days by week, ending today, with the hours per day of each week', () => {
    const s = periodStats(week, 30, 16, now);
    expect(s.days).toBe(30);
    expect(s.bars).toHaveLength(5);
    expect(s.bars.at(-1)).toEqual({ day: '2026-11-24', ms: (107 * H + 5 * M) / 7 });
  });

  it('covers today and the 29 days before it over 30 days', () => {
    // 1 November is the oldest day of the period; 31 October is out.
    const edges = [endingOn(1, 16), fast('o', new Date(2026, 9, 30, 20), new Date(2026, 9, 31, 12))];
    expect(periodStats(edges, 30, 16, now)).toMatchObject({ count: 1, totalMs: 16 * H });
  });

  it('covers everything from the first fast with Tout', () => {
    expect(periodStats(week, 'all', 16, now)).toMatchObject({ count: 6, days: 7 });
    expect(periodStats([], 'all', 16, now)).toMatchObject({ count: 0, days: 1 });
  });
});

describe('fromPlanHistory', () => {
  const omad = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 480, days: [0, 1, 2, 3, 4, 5, 6] };
  const versions: PlanVersion[] = [{ plan: omad, effectiveFrom: at(27, 0) }];
  const now = at(30, 9);

  it('copies the Completed and Broken fasts as lived, not the Skipped one, and the one in progress', () => {
    const copied = fromPlanHistory(
      versions,
      [{ plannedStart: at(27, 20), start: at(27, 19), end: at(28, 12) }],
      [
        { fastStart: at(28, 20), status: 'broken', brokenAt: at(29, 9, 30) },
        { fastStart: at(26, 20), status: 'skipped' },
      ],
      now,
    );
    expect(copied).toEqual([
      { id: `plan-${at(27, 20).getTime()}`, start: at(27, 19), end: at(28, 12) },
      { id: `plan-${at(28, 20).getTime()}`, start: at(28, 20), end: at(29, 9, 30) },
      { id: `plan-${at(29, 20).getTime()}`, start: at(29, 20) },
    ]);
  });

  it('copies the Ramadan fasts too, from Imsak to Iftar', () => {
    const ramadan: RamadanContext = {
      periods: [{ hijriYear: 1448, start: '2026-11-28', days: 30 }],
      times: (day) => ({ imsak: new Date(day.getTime() + 6 * H), iftar: new Date(day.getTime() + 17 * H) }),
    };
    expect(fromPlanHistory([], [], [], now, ramadan)).toEqual([
      { id: `plan-${at(28).getTime()}`, start: at(28, 6), end: at(28, 17) },
      { id: `plan-${at(29).getTime()}`, start: at(29, 6), end: at(29, 17) },
      { id: `plan-${at(30).getTime()}`, start: at(30, 6) },
    ]);
  });

  it('gives the same ids each time', () => {
    expect(fromPlanHistory(versions, [], [], now)).toEqual(fromPlanHistory(versions, [], [], now));
  });

  it('leaves out a Skipped fast in progress, and copies nothing without a Plan', () => {
    expect(fromPlanHistory(versions, [], [{ fastStart: at(29, 20), status: 'skipped' }], now).map((f) => f.end)).not.toContain(undefined);
    expect(fromPlanHistory([], [], [], now)).toEqual([]);
  });
});

describe('forgottenHours', () => {
  it('proposes 16 h ending at noon on the day, or ending now when noon is still to come', () => {
    expect(forgottenHours('2026-11-23', at(30, 9))).toEqual({ start: at(22, 20), end: at(23, 12) });
    expect(forgottenHours('2026-11-30', at(30, 9))).toEqual({ start: at(29, 17), end: at(30, 9) });
  });
});
