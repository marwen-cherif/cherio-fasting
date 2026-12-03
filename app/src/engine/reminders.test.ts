import type { ManualFast } from './fasts';
import { reminderNotifications, type Reminder } from './reminders';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const water: Reminder = { id: 'r1', label: "Boire de l'eau", period: 'fast', paused: false, every: { minutes: 120 } };
const snack: Reminder = { id: 'r3', label: 'Collation', period: 'eating', paused: false, every: { minutes: 240 } };
const times = (list: { at: Date }[]) => list.map((n) => n.at);
// A fast started on 2 March at 20:00, still in progress.
const fasting: ManualFast[] = [{ id: 'a', start: at(2026, 3, 1, 20), end: at(2026, 3, 2, 12) }, { id: 'b', start: at(2026, 3, 2, 20) }];

describe('reminderNotifications', () => {
  it('rings every X hours from the start of the fast in progress, up to the horizon', () => {
    const list = reminderNotifications([water], fasting, at(2026, 3, 2, 20), 7 / 24);

    expect(times(list)).toEqual([at(2026, 3, 2, 22), at(2026, 3, 3, 0), at(2026, 3, 3, 2)]);
    expect(list[0]).toMatchObject({ label: "Boire de l'eau", when: 'fast' });
    expect(reminderNotifications([snack], fasting, at(2026, 3, 2, 20), 2)).toEqual([]);
  });

  it('stops the fast Reminders at the stop, and starts the eating window ones', () => {
    const stopped = [fasting[0], { ...fasting[1], end: at(2026, 3, 3, 12, 42) }];

    expect(reminderNotifications([water], stopped, at(2026, 3, 3, 12, 42), 1)).toEqual([]);
    expect(times(reminderNotifications([snack], stopped, at(2026, 3, 3, 12, 42), 9 / 24))).toEqual([at(2026, 3, 3, 16, 42), at(2026, 3, 3, 20, 42)]);
  });

  it('rings at fixed times, only those inside the active period, on the wall clock across a DST change', () => {
    // Europe/Paris switches to summer time on 2026-03-29 at 02:00.
    const morning: Reminder = { id: 'r4', label: 'Eau', period: 'fast', paused: false, times: [{ hour: 8, minute: 0 }] };
    const list = reminderNotifications([morning], [{ id: 'c', start: at(2026, 3, 28, 10) }], at(2026, 3, 28, 12), 2);
    expect(times(list)).toEqual([at(2026, 3, 29, 8), at(2026, 3, 30, 8)]);
  });

  it('rings nothing while paused, nor without any fast recorded', () => {
    expect(reminderNotifications([{ ...water, paused: true }], fasting, at(2026, 3, 2, 21), 2)).toEqual([]);
    expect(reminderNotifications([water, snack], [], at(2026, 3, 2, 21), 2)).toEqual([]);
  });
});
