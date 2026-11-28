import { fastsBetween, type DeclaredStatus, type Plan, type PlanVersion, type RamadanContext } from './schedule';
import type { RamadanPeriod } from './ramadan';
import { durationStats, ramadanSummaries } from './stats';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// Fasts from 20:00 to 12:00 the next day: 16 hours.
const sixteenEight: Plan = { eatingWindowStart: { hour: 12, minute: 0 }, eatingWindowMinutes: 480, days: EVERY_DAY };
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const H = 3_600_000;
const always: PlanVersion[] = [{ plan: sixteenEight, effectiveFrom: at(2000, 1, 1) }];

describe('durationStats', () => {
  // Noon: the Fast that ends at 12:00 today is over.
  const now = at(2026, 6, 14, 12);

  it('averages and totals the real hours of the Fasts over 7 days, 30 days and a year', () => {
    const [week, month, year] = durationStats(always, now, []);

    expect(week).toEqual({ days: 7, count: 7, totalMs: 7 * 16 * H, averageMs: 16 * H });
    expect(month).toMatchObject({ days: 30, count: 30, totalMs: 30 * 16 * H });
    expect(year).toMatchObject({ days: 365, count: 365, averageMs: 16 * H });
  });

  it('counts a Broken Fast up to its Broken time and leaves a Skipped Fast out', () => {
    const declared: DeclaredStatus[] = [
      { fastStart: at(2026, 6, 12, 20), status: 'broken', brokenAt: at(2026, 6, 13, 4) },
      { fastStart: at(2026, 6, 11, 20), status: 'skipped' },
    ];
    const [week] = durationStats(always, now, declared);

    expect(week).toEqual({ days: 7, count: 6, totalMs: 5 * 16 * H + 8 * H, averageMs: (5 * 16 * H + 8 * H) / 6 });
  });

  it('uses the new hours of a changed Fast and leaves out the Fast in progress', () => {
    const changed = { plannedStart: at(2026, 6, 13, 20), start: at(2026, 6, 13, 22), end: at(2026, 6, 14, 12) };
    const [week] = durationStats(always, at(2026, 6, 14, 11), [], [changed]);

    // The Fast that ends at noon today is still in progress at 11:00.
    expect(week).toMatchObject({ count: 7, totalMs: 7 * 16 * H });
    expect(durationStats(always, now, [], [changed])[0]).toMatchObject({ count: 7, totalMs: 6 * 16 * H + 14 * H });
  });

  it('counts in local days across a DST change', () => {
    // Europe/Paris switches to summer time on 2026-03-29: a week back from 4 April at noon is 28 March at noon, and the Fast of that night lasts 15 hours.
    expect(durationStats(always, at(2026, 4, 4, 12), [])[0]).toMatchObject({ count: 7, totalMs: 6 * 16 * H + 15 * H });
  });

  it('gives an average of zero without any Fast', () => {
    expect(durationStats([], now, [])[0]).toEqual({ days: 7, count: 0, totalMs: 0, averageMs: 0 });
  });
});

describe('ramadanSummaries', () => {
  const periods: RamadanPeriod[] = [
    { hijriYear: 1446, start: '2025-03-01', days: 29 },
    { hijriYear: 1447, start: '2026-02-18', days: 30 },
    { hijriYear: 1448, start: '2027-02-08', days: 29 },
  ];
  // Every Ramadan Fast from 05:00 to 21:00; its identity is the local midnight of its day.
  const ramadan: RamadanContext = {
    periods,
    times: (day) => ({ imsak: new Date(day.getTime() + 5 * H), iftar: new Date(day.getTime() + 21 * H) }),
  };
  const now = at(2026, 3, 10, 12);

  it('counts the Completed, Broken and Skipped days of each Ramadan that started, the latest first', () => {
    const declared: DeclaredStatus[] = [
      { fastStart: at(2025, 3, 4), status: 'skipped' },
      { fastStart: at(2026, 2, 20), status: 'broken', brokenAt: at(2026, 2, 20, 15) },
      { fastStart: at(2026, 2, 21), status: 'skipped' },
      { fastStart: at(2026, 2, 22), status: 'skipped' },
    ];

    // On 10 March at noon, 20 days of 1447 are over and the Fast of the day is in progress.
    expect(ramadanSummaries(ramadan, now, declared)).toEqual([
      { period: periods[1], completed: 17, broken: 1, skipped: 2 },
      { period: periods[0], completed: 28, broken: 0, skipped: 1 },
    ]);
  });

  it('uses the new hours of a changed Ramadan Fast', () => {
    const later = { plannedStart: at(2026, 3, 10), start: at(2026, 3, 10, 5), end: at(2026, 3, 10, 11) };

    expect(ramadanSummaries(ramadan, now, [], [later])[0]).toMatchObject({ completed: 21 });
  });
});

describe('statistics over several years (generated data)', () => {
  // 5 years of 16:8 with a confirmed Ramadan each year, a Broken Fast every 9 days, a Skipped one every
  // 13 days and a changed Fast every 11 days.
  const periods: RamadanPeriod[] = [
    { hijriYear: 1442, start: '2021-04-13', days: 30 },
    { hijriYear: 1443, start: '2022-04-02', days: 30 },
    { hijriYear: 1444, start: '2023-03-23', days: 29 },
    { hijriYear: 1445, start: '2024-03-11', days: 30 },
    { hijriYear: 1446, start: '2025-03-01', days: 29 },
  ];
  const ramadan: RamadanContext = {
    periods,
    times: (day) => ({ imsak: new Date(day.getTime() + 5 * H), iftar: new Date(day.getTime() + 21 * H) }),
  };
  const versions = [{ plan: sixteenEight, effectiveFrom: at(2021, 1, 1) }];
  const now = at(2026, 1, 1);
  const fasts = fastsBetween(versions, at(2021, 1, 1), now, [], ramadan);
  const declared: DeclaredStatus[] = fasts.flatMap<DeclaredStatus>((f, i) =>
    i % 9 === 0
      ? [{ fastStart: f.plannedStart, status: 'broken' as const, brokenAt: f.start }]
      : i % 13 === 0
        ? [{ fastStart: f.plannedStart, status: 'skipped' as const }]
        : [],
  );
  const overrides = fasts.filter((_, i) => i % 11 === 0).map((f) => ({ ...f, start: new Date(f.start.getTime() + H) }));

  it('computes the durations and every Ramadan summary quickly', () => {
    const t0 = performance.now();
    const [, , year] = durationStats(versions, now, declared, overrides, ramadan);
    const summaries = ramadanSummaries(ramadan, now, declared, overrides);
    const ms = performance.now() - t0;

    expect(fasts.length).toBeGreaterThan(1800);
    expect(year.count).toBeGreaterThan(300);
    expect(summaries).toHaveLength(5);
    summaries.forEach((s) => expect(s.completed + s.broken + s.skipped).toBe(s.period.days));
    // A budget a slow, shared CI runner holds: a walk that grows with the square of the history would blow it.
    expect(ms).toBeLessThan(500);
  });
});
