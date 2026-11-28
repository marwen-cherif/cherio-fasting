import { reminderNotifications, type Reminder } from './reminders';
import type { Plan, PlanVersion, RamadanContext } from './schedule';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const omad: Plan = { eatingWindowStart: { hour: 19, minute: 0 }, eatingWindowMinutes: 60, days: EVERY_DAY };
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const omadAlways: PlanVersion[] = [{ plan: omad, effectiveFrom: at(2000, 1, 1) }];
const water: Reminder = { id: 'r1', label: "Boire de l'eau", period: 'fast', paused: false, every: { minutes: 120 } };
const times = (list: { at: Date }[]) => list.map((n) => n.at);

describe('reminderNotifications', () => {
  it('rings every X hours, only during the Fast', () => {
    // Fast 2 March 20:00 → 3 March 19:00, then the Eating window until 20:00. Horizon: until 21:00.
    const list = reminderNotifications([water], omadAlways, at(2026, 3, 3, 12), 9 / 24);

    expect(times(list)).toEqual([at(2026, 3, 3, 14), at(2026, 3, 3, 16), at(2026, 3, 3, 18)]);
    expect(list[0]).toMatchObject({ title: "Boire de l'eau" });
  });

  it('rings at fixed times, only those inside the active period', () => {
    // Eating window 19:00 → 20:00 every day: 19:30 is inside, 12:00 is not.
    const tea: Reminder = { id: 'r2', label: 'Thé', period: 'eating', paused: false, times: [{ hour: 12, minute: 0 }, { hour: 19, minute: 30 }] };
    const list = reminderNotifications([tea], omadAlways, at(2026, 3, 3, 8), 2);

    expect(times(list)).toEqual([at(2026, 3, 3, 19, 30), at(2026, 3, 4, 19, 30)]);
    expect(list[0]).toMatchObject({ title: 'Thé', body: "Pendant l'Eating window" });
  });

  it('rings nothing while paused', () => {
    expect(reminderNotifications([{ ...water, paused: true }], omadAlways, at(2026, 3, 3, 12), 2)).toEqual([]);
  });

  it('treats the time after a Broken Fast as the Eating window', () => {
    const broken = { fastStart: at(2026, 3, 2, 20), status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };
    const snack: Reminder = { id: 'r3', label: 'Collation', period: 'eating', paused: false, every: { minutes: 240 } };

    // The Eating window now runs from the Broken time (3 March 09:00) to the next Fast at 20:00.
    expect(times(reminderNotifications([snack], omadAlways, at(2026, 3, 3, 10), 10 / 24, [broken]))).toEqual([
      at(2026, 3, 3, 13),
      at(2026, 3, 3, 17),
    ]);
    expect(reminderNotifications([water], omadAlways, at(2026, 3, 3, 10), 9 / 24, [broken])).toEqual([]);
  });

  it('keeps fixed times on the wall clock across a DST change', () => {
    // Europe/Paris switches to summer time on 2026-03-29 at 02:00.
    const night: Reminder = { id: 'r4', label: 'Eau', period: 'fast', paused: false, times: [{ hour: 8, minute: 0 }] };
    expect(times(reminderNotifications([night], omadAlways, at(2026, 3, 28, 12), 2))).toEqual([at(2026, 3, 29, 8), at(2026, 3, 30, 8)]);
  });

  it('joins the Eating windows around a Skipped Fast', () => {
    const skipped = { fastStart: at(2026, 3, 2, 20), status: 'skipped' as const };
    const snack: Reminder = { id: 'r3', label: 'Collation', period: 'eating', paused: false, times: [{ hour: 12, minute: 0 }] };

    expect(times(reminderNotifications([snack], omadAlways, at(2026, 3, 3, 8), 0.5, [skipped]))).toEqual([at(2026, 3, 3, 12)]);
  });

  it('rings during the long Eating window of a Plan that skips days, up to the end of the horizon', () => {
    // 2026-03-02 is a Monday. Fasts on Mondays only: Eating window from Monday 19:00 to Sunday 20:00.
    const mondays: PlanVersion[] = [{ plan: { ...omad, days: [1] }, effectiveFrom: at(2000, 1, 1) }];
    const tea: Reminder = { id: 'r2', label: 'Thé', period: 'eating', paused: false, times: [{ hour: 16, minute: 0 }] };

    expect(times(reminderNotifications([tea], mondays, at(2026, 3, 3, 8), 2))).toEqual([at(2026, 3, 3, 16), at(2026, 3, 4, 16)]);
  });

  describe('during a Ramadan period', () => {
    // 1447: 18 February → 19 March 2026, Eid on 20 March. Imsak 06:00, Iftar 18:30.
    const ramadan: RamadanContext = {
      periods: [{ hijriYear: 1447, start: '2026-02-18', days: 30 }],
      times: (day) => ({
        imsak: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 6),
        iftar: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 30),
      }),
    };
    const snack: Reminder = { id: 'r3', label: 'Collation', period: 'eating', paused: false, times: [{ hour: 22, minute: 0 }, { hour: 12, minute: 0 }] };
    const noon: Reminder = { id: 'r5', label: 'Eau', period: 'fast', paused: false, times: [{ hour: 12, minute: 0 }, { hour: 23, minute: 0 }] };

    it('rings no Reminder between Imsak and Iftar', () => {
      const list = reminderNotifications([water, snack, noon], omadAlways, at(2026, 3, 2, 0), 3, [], [], ramadan);

      expect(list.length).toBeGreaterThan(0);
      for (const { at: t } of list) {
        const minutes = t.getHours() * 60 + t.getMinutes();
        expect(minutes < 6 * 60 || minutes >= 18 * 60 + 30).toBe(true);
      }
    });

    it('moves the Fast Reminders between Iftar and Suhoor', () => {
      // The night of 2 March: Iftar at 18:30, Imsak on 3 March at 06:00.
      const list = reminderNotifications([water], omadAlways, at(2026, 3, 2, 8), 1, [], [], ramadan);

      expect(times(list)).toEqual([20, 22, 24, 26, 28].map((h) => at(2026, 3, 2, h, 30)));
      expect(list[0]).toMatchObject({ title: "Boire de l'eau", body: "Entre l'Iftar et le Suhoor" });
      expect(times(reminderNotifications([noon], omadAlways, at(2026, 3, 2, 8), 1, [], [], ramadan))).toEqual([at(2026, 3, 2, 23)]);
    });

    it('rings the Fast Reminders on the night of the first Suhoor, before day 1', () => {
      // The last Plan Fast ends on 17 February at 19:00 (the Plan is paused from 18 February), Imsak on day 1 at 06:00.
      expect(times(reminderNotifications([noon], omadAlways, at(2026, 2, 17, 8), 1, [], [], ramadan))).toEqual([at(2026, 2, 17, 12), at(2026, 2, 17, 23)]);
      // Fasts on Mondays only: the last Plan Fast ends on Monday 16 February, but the night starts at the eve's Iftar.
      const mondays: PlanVersion[] = [{ plan: { ...omad, days: [1] }, effectiveFrom: at(2000, 1, 1) }];
      expect(times(reminderNotifications([noon], mondays, at(2026, 2, 17, 0), 1, [], [], ramadan))).toEqual([at(2026, 2, 17, 23)]);
    });

    it('keeps the Eating window Reminders on the night from Iftar to Imsak', () => {
      expect(times(reminderNotifications([snack], omadAlways, at(2026, 3, 2, 8), 1, [], [], ramadan))).toEqual([at(2026, 3, 2, 22)]);
    });

    it('goes back to the normal periods after Eid, with no setting to change', () => {
      const after = at(2026, 3, 21, 8);
      const list = reminderNotifications([water, snack, noon], omadAlways, after, 2, [], [], ramadan);

      expect(list).toEqual(reminderNotifications([water, snack, noon], omadAlways, after, 2));
      expect(list.some((n) => n.body === 'Pendant le Fast')).toBe(true);
    });
  });
});
