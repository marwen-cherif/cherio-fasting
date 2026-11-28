import { addDays, lastDay, nextRamadan, ramadanConfirmationNotifications, ramadanPeriodOn, shiftRamadan } from './ramadan';

describe('nextRamadan', () => {
  // Published Umm al-Qura dates: 1 Ramadan and the Eid (1 Shawwal) of each year.
  it.each([
    [new Date(2023, 0, 1), { hijriYear: 1444, start: '2023-03-23', days: 29 }], // Eid 21 April 2023
    [new Date(2024, 0, 1), { hijriYear: 1445, start: '2024-03-11', days: 30 }], // Eid 10 April 2024
    [new Date(2025, 0, 1), { hijriYear: 1446, start: '2025-03-01', days: 29 }], // Eid 30 March 2025
    [new Date(2026, 0, 1), { hijriYear: 1447, start: '2026-02-18', days: 30 }], // Eid 20 March 2026
  ])('proposes the Umm al-Qura dates of the next Ramadan from %s', (now, expected) => {
    expect(nextRamadan(now)).toEqual(expected);
  });

  it('proposes the current Ramadan until its last day, then the next one', () => {
    expect(nextRamadan(new Date(2025, 2, 29, 23, 0))?.hijriYear).toBe(1446);
    expect(nextRamadan(new Date(2025, 2, 30, 0, 0))?.hijriYear).toBe(1447);
  });

  it('keeps proposing a year confirmed to end later than proposed until its confirmed last day', () => {
    const confirmed = [{ hijriYear: 1446, start: '2025-03-02', days: 29 } as const]; // Ends 30 March.
    expect(nextRamadan(new Date(2025, 2, 30, 12), confirmed)).toEqual({ hijriYear: 1446, start: '2025-03-01', days: 29 });
    expect(nextRamadan(new Date(2025, 2, 31, 12), confirmed)?.hijriYear).toBe(1447);
  });

  it('proposes nothing beyond the calendar table', () => {
    expect(nextRamadan(new Date(2100, 0, 1))).toBeUndefined();
  });
});

describe('the Umm al-Qura table', () => {
  // ICU (in Node, where the tests run) is the independent source the table was taken from.
  const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', year: 'numeric', month: 'numeric' });
  const monthOf = (day: string) => {
    const parts = hijri.formatToParts(new Date(day));
    return `${parseInt(parts.find((p) => p.type === 'year')!.value)}-${parts.find((p) => p.type === 'month')!.value}`;
  };

  it('matches ICU for every year it covers', () => {
    let period = nextRamadan(new Date(2019, 0, 1));
    while (period) {
      expect([monthOf(addDays(period.start, -1)), monthOf(period.start), monthOf(lastDay(period)), monthOf(addDays(lastDay(period), 1))]).toEqual(
        [`${period.hijriYear}-8`, `${period.hijriYear}-9`, `${period.hijriYear}-9`, `${period.hijriYear}-10`],
      );
      period = nextRamadan(new Date(`${addDays(lastDay(period), 1)}T12:00`));
    }
  });
});

describe('shiftRamadan', () => {
  const proposal = { hijriYear: 1448, start: '2027-02-08', days: 29 } as const; // Last day 8 March.

  it('moves the start and the end by at most one day each', () => {
    expect(shiftRamadan(proposal, 1, 29)).toEqual({ hijriYear: 1448, start: '2027-02-09', days: 29 }); // Ends 9 March.
    expect(shiftRamadan(proposal, 0, 30)).toEqual({ hijriYear: 1448, start: '2027-02-08', days: 30 }); // Ends 9 March.
    expect(shiftRamadan(proposal, -1, 29)).toEqual({ hijriYear: 1448, start: '2027-02-07', days: 29 }); // Ends 7 March.
  });

  it('refuses dates whose end moves by two days', () => {
    expect(shiftRamadan(proposal, 1, 30)).toBeUndefined(); // Would end 10 March.
    expect(shiftRamadan({ ...proposal, days: 30 }, -1, 29)).toBeUndefined(); // Would end 7 March instead of 9.
  });
});

describe('ramadanPeriodOn', () => {
  const confirmed = [{ hijriYear: 1448, start: '2027-02-09', days: 29 } as const];

  it('gives the confirmed Ramadan period that the local day falls in', () => {
    expect(ramadanPeriodOn(confirmed, new Date(2027, 1, 9, 0, 30))).toEqual(confirmed[0]);
    expect(ramadanPeriodOn(confirmed, new Date(2027, 2, 9, 23, 30))).toEqual(confirmed[0]);
  });

  it('gives nothing outside it, even on a day the proposal covers', () => {
    expect(ramadanPeriodOn(confirmed, new Date(2027, 1, 8, 12))).toBeUndefined(); // Proposed start, moved by the user.
    expect(ramadanPeriodOn(confirmed, new Date(2027, 2, 10, 12))).toBeUndefined(); // Eid.
    expect(ramadanPeriodOn([], new Date(2028, 0, 30, 12))).toBeUndefined(); // 1449, proposed but not confirmed.
  });
});

describe('ramadanConfirmationNotifications', () => {
  it('asks, three days before the proposed start, to confirm the dates', () => {
    expect(ramadanConfirmationNotifications([], new Date(2026, 10, 28))).toEqual([
      {
        at: new Date(2027, 1, 5, 10, 0),
        title: 'Confirmer la Ramadan period',
        body: 'Début proposé le lundi 8 février 2027. Confirme ou décale les dates dans les Réglages.',
      },
    ]);
  });

  it('asks nothing once that Ramadan period is confirmed', () => {
    expect(ramadanConfirmationNotifications([{ hijriYear: 1448, start: '2027-02-09', days: 30 }], new Date(2026, 10, 28))).toEqual([]);
  });

  it('asks nothing once the reminder time has passed', () => {
    expect(ramadanConfirmationNotifications([], new Date(2027, 1, 5, 10, 0))).toEqual([]);
  });
});
