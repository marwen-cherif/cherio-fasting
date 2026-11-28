import { currentState, fastsBetween, type Plan } from './schedule';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const omad: Plan = { eatingWindowStart: { hour: 19, minute: 0 }, eatingWindowMinutes: 60 };

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const hours = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3_600_000;

describe('fastsBetween', () => {
  it('creates one OMAD Fast per day, from the end of the Eating window to the next one', () => {
    const fasts = fastsBetween(omad, at(2026, 3, 2), at(2026, 3, 5));

    expect(fasts.map((f) => [f.start, f.end])).toEqual([
      [at(2026, 3, 1, 20), at(2026, 3, 2, 19)],
      [at(2026, 3, 2, 20), at(2026, 3, 3, 19)],
      [at(2026, 3, 3, 20), at(2026, 3, 4, 19)],
      [at(2026, 3, 4, 20), at(2026, 3, 5, 19)],
    ]);
    fasts.forEach((f) => expect(hours(f.start, f.end)).toBe(23));
  });

  it('never returns overlapping Fasts', () => {
    const fasts = fastsBetween(omad, at(2026, 1, 1), at(2026, 12, 31));
    for (let i = 1; i < fasts.length; i++) {
      expect(fasts[i].start.getTime()).toBeGreaterThanOrEqual(fasts[i - 1].end.getTime());
    }
  });

  it('keeps wall-clock times across a DST change', () => {
    // Europe/Paris switches to summer time on 2026-03-29 at 02:00.
    const [fast] = fastsBetween(omad, at(2026, 3, 29, 12), at(2026, 3, 29, 13));

    expect(fast.start).toEqual(at(2026, 3, 28, 20));
    expect(fast.end).toEqual(at(2026, 3, 29, 19));
    expect(hours(fast.start, fast.end)).toBe(22);
  });
});

describe('currentState', () => {
  it('is fasting with elapsed and remaining time during a Fast', () => {
    const state = currentState(omad, at(2026, 3, 3, 8));

    expect(state.kind).toBe('fasting');
    if (state.kind !== 'fasting') return;
    expect(state.fast).toEqual({ start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 19) });
    expect(state.elapsedMs).toBe(12 * 3_600_000);
    expect(state.remainingMs).toBe(11 * 3_600_000);
  });

  it('is eating with time until the next Fast during the Eating window', () => {
    const state = currentState(omad, at(2026, 3, 3, 19, 15));

    expect(state.kind).toBe('eating');
    if (state.kind !== 'eating') return;
    expect(state.nextFast.start).toEqual(at(2026, 3, 3, 20));
    expect(state.untilNextFastMs).toBe(45 * 60_000);
  });

  it('treats the exact end of a Fast as the start of the Eating window', () => {
    expect(currentState(omad, at(2026, 3, 3, 19)).kind).toBe('eating');
    expect(currentState(omad, at(2026, 3, 3, 20)).kind).toBe('fasting');
  });
});
