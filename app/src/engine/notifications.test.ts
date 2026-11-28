import { notificationsBetween, type NotificationSettings } from './notifications';
import type { Plan, PlanVersion, RamadanContext } from './schedule';

// Tests run with TZ=Europe/Paris (see jest.global-setup.js).
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const omad: Plan = { eatingWindowStart: { hour: 19, minute: 0 }, eatingWindowMinutes: 60, days: EVERY_DAY };
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const omadAlways: PlanVersion[] = [{ plan: omad, effectiveFrom: at(2000, 1, 1) }];
const ALL: NotificationSettings = { fastStart: true, fastEnd: true, eatingWindowEnding: true, suhoor: true, iftar: true, suhoorMinutes: 30 };
const brief = (list: { kind: string; at: Date }[]) => list.map((n) => [n.kind, n.at]);

describe('notificationsBetween', () => {
  it('lists, in order, the end of each Fast, the end of the Eating window soon, and the start of the next Fast', () => {
    const list = notificationsBetween(omadAlways, at(2026, 3, 3, 8), ALL, 2);

    expect(brief(list)).toEqual([
      ['fastEnd', at(2026, 3, 3, 19)],
      ['eatingWindowEnding', at(2026, 3, 3, 19, 30)],
      ['fastStart', at(2026, 3, 3, 20)],
      ['fastEnd', at(2026, 3, 4, 19)],
      ['eatingWindowEnding', at(2026, 3, 4, 19, 30)],
      ['fastStart', at(2026, 3, 4, 20)],
    ]);
  });

  it('gives each notification a French label', () => {
    const list = notificationsBetween(omadAlways, at(2026, 3, 3, 8), ALL, 1);

    expect(list.map(({ title, body }) => [title, body])).toEqual([
      ['Fast terminé', "L'Eating window est ouverte."],
      ["L'Eating window se termine bientôt", 'Le Fast commence à 20:00.'],
      ['Le Fast commence', 'Fin prévue à 19:00.'],
    ]);
  });

  it('leaves out the kinds turned off in the settings', () => {
    const list = notificationsBetween(omadAlways, at(2026, 3, 3, 8), { ...ALL, fastStart: false, fastEnd: false }, 2);

    expect(list.map((n) => n.kind)).toEqual(['eatingWindowEnding', 'eatingWindowEnding']);
  });

  it.each([
    ['summer time', at(2026, 3, 28, 21)], // Europe/Paris: 29 March 2026, 02:00 -> 03:00
    ['winter time', at(2026, 10, 24, 21)], // Europe/Paris: 25 October 2026, 03:00 -> 02:00
  ])('keeps wall-clock times across the switch to %s', (_, now) => {
    const day = now.getDate() + 1;
    const list = notificationsBetween(omadAlways, now, ALL, 1);

    expect(brief(list)).toEqual([
      ['fastEnd', at(2026, now.getMonth() + 1, day, 19)],
      ['eatingWindowEnding', at(2026, now.getMonth() + 1, day, 19, 30)],
      ['fastStart', at(2026, now.getMonth() + 1, day, 20)],
    ]);
  });

  it('never warns about the end of an Eating window during the Fast before it', () => {
    // OMAD Fast ends 3 March 19:00, then a Plan whose Fasts start at 19:10: a 10-minute Eating window.
    const shortWindow: Plan = { eatingWindowStart: { hour: 18, minute: 40 }, eatingWindowMinutes: 30, days: EVERY_DAY };
    const versions = [...omadAlways, { plan: shortWindow, effectiveFrom: at(2026, 3, 3, 19) }];
    const list = notificationsBetween(versions, at(2026, 3, 3, 8), ALL, 1);

    expect(brief(list).slice(0, 2)).toEqual([
      ['fastEnd', at(2026, 3, 3, 19)],
      ['fastStart', at(2026, 3, 3, 19, 10)],
    ]);
  });

  it('drops the notifications of a Fast declared Broken or Skipped', () => {
    const broken = { fastStart: at(2026, 3, 2, 20), status: 'broken' as const, brokenAt: at(2026, 3, 3, 9) };
    const list = notificationsBetween(omadAlways, at(2026, 3, 3, 10), ALL, 1, [broken]);

    expect(brief(list)).toEqual([
      ['eatingWindowEnding', at(2026, 3, 3, 19, 30)],
      ['fastStart', at(2026, 3, 3, 20)],
    ]);
  });

  it('follows the new hours of overridden Fasts', () => {
    // Restaurant on 3 March: the Fast ends at 21:00, the next one starts at 23:00.
    const overrides = [
      { plannedStart: at(2026, 3, 2, 20), start: at(2026, 3, 2, 20), end: at(2026, 3, 3, 21) },
      { plannedStart: at(2026, 3, 3, 20), start: at(2026, 3, 3, 23), end: at(2026, 3, 4, 19) },
    ];
    const list = notificationsBetween(omadAlways, at(2026, 3, 3, 10), ALL, 1, [], overrides);

    expect(brief(list)).toEqual([
      ['fastEnd', at(2026, 3, 3, 21)],
      ['eatingWindowEnding', at(2026, 3, 3, 22, 30)],
      ['fastStart', at(2026, 3, 3, 23)],
    ]);
  });

  describe('during Ramadan', () => {
    const ramadan: RamadanContext = {
      periods: [{ hijriYear: 1447, start: '2026-02-18', days: 30 }],
      times: (day) => ({
        imsak: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 6),
        iftar: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 30),
      }),
    };

    it('reminds of the Suhoor before Imsak and announces the Iftar, instead of the Plan notifications', () => {
      const list = notificationsBetween(omadAlways, at(2026, 3, 2, 8), ALL, 1, [], [], ramadan);

      expect(brief(list)).toEqual([
        ['iftar', at(2026, 3, 2, 18, 30)],
        ['suhoor', at(2026, 3, 3, 5, 30)],
      ]);
      expect(list.map((n) => n.title)).toEqual(["C'est l'heure de l'Iftar", 'Le Suhoor se termine bientôt']);
    });

    it('follows the Suhoor delay and the switches of the settings', () => {
      const list = notificationsBetween(omadAlways, at(2026, 3, 2, 8), { ...ALL, suhoorMinutes: 45, iftar: false }, 1, [], [], ramadan);
      expect(brief(list)).toEqual([['suhoor', at(2026, 3, 3, 5, 15)]]);
    });
  });
});
