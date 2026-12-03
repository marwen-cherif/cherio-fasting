import { notificationsBetween, type NotificationSettings } from './notifications';
import type { RamadanContext } from './schedule';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const ALL: NotificationSettings = { suhoor: true, iftar: true, suhoorMinutes: 30 };
const brief = (list: { kind: string; at: Date }[]) => list.map((n) => [n.kind, n.at]);

describe('notificationsBetween', () => {
  const ramadan: RamadanContext = {
    periods: [{ hijriYear: 1447, start: '2026-02-18', days: 30 }],
    times: (day) => ({
      imsak: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 6),
      iftar: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 30),
    }),
  };

  it('reminds of the Suhoor before Imsak and announces the Iftar during Ramadan', () => {
    expect(brief(notificationsBetween(at(2026, 3, 2, 8), ALL, 1, [], ramadan))).toEqual([
      ['iftar', at(2026, 3, 2, 18, 30)],
      ['suhoor', at(2026, 3, 3, 5, 30)],
    ]);
  });

  it('follows the Suhoor delay and the switches of the settings', () => {
    const list = notificationsBetween(at(2026, 3, 2, 8), { ...ALL, suhoorMinutes: 45, iftar: false }, 1, [], ramadan);
    expect(brief(list)).toEqual([['suhoor', at(2026, 3, 3, 5, 15)]]);
  });

  it('drops the notifications of a Ramadan day declared Skipped', () => {
    const skipped = { fastStart: at(2026, 3, 2), status: 'skipped' as const };
    expect(brief(notificationsBetween(at(2026, 3, 2, 8), ALL, 1, [skipped], ramadan))).toEqual([['suhoor', at(2026, 3, 3, 5, 30)]]);
  });

  it('has nothing outside Ramadan: the start and end of a fast are no longer announced', () => {
    expect(notificationsBetween(at(2026, 5, 2, 8), ALL, 14, [], ramadan)).toEqual([]);
    expect(notificationsBetween(at(2026, 3, 2, 8), ALL, 14, [])).toEqual([]);
  });
});
