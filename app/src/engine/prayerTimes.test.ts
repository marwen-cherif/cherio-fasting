import { methodForCountry, prayerTimes, roundPosition } from './prayerTimes';

// Reference times published by api.aladhan.com for 1 March 2026 (methods 12, 21, 3, 19, 18), written in UTC.
const MARCH_1 = new Date(2026, 2, 1);
const utc = (hour: number, minute: number) => new Date(Date.UTC(2026, 2, 1, hour, minute));
const TOLERANCE_MS = 3 * 60_000;
const expectNear = (actual: Date, expected: Date) => expect(Math.abs(actual.getTime() - expected.getTime())).toBeLessThanOrEqual(TOLERANCE_MS);

describe('prayerTimes', () => {
  it.each([
    // city, position, method, fajr (UTC), maghrib (UTC)
    ['Paris (UOIF 12°)', { latitude: 48.8566, longitude: 2.3522 }, 'uoif', utc(5, 25), utc(17, 34)],
    ['Casablanca (Maroc)', { latitude: 33.5731, longitude: -7.5898 }, 'morocco', utc(5, 31), utc(18, 32)],
    ['Londres (MWL)', { latitude: 51.5074, longitude: -0.1278 }, 'mwl', utc(4, 55), utc(17, 41)],
    ['Alger (Algérie)', { latitude: 36.7538, longitude: 3.0588 }, 'algeria', utc(4, 53), utc(17, 42)],
    ['Tunis (Tunisie)', { latitude: 36.8065, longitude: 10.1815 }, 'tunisia', utc(4, 24), utc(17, 13)],
  ] as const)('matches the published fajr and maghrib for %s', (_, position, method, fajr, maghrib) => {
    const times = prayerTimes(position, MARCH_1, method, 0);

    expectNear(times.fajr, fajr);
    expectNear(times.maghrib, maghrib);
  });

  it('puts the Imsak the offset before the fajr', () => {
    const times = prayerTimes({ latitude: 48.8566, longitude: 2.3522 }, MARCH_1, 'uoif', 10);

    expect(times.fajr.getTime() - times.imsak.getTime()).toBe(10 * 60_000);
  });
});

describe('methodForCountry', () => {
  it.each([
    ['FR', 'uoif'],
    ['MA', 'morocco'],
    ['DZ', 'algeria'],
    ['TN', 'tunisia'],
    ['GB', 'mwl'],
    [null, 'mwl'],
  ] as const)('picks the method of %s', (country, method) => {
    expect(methodForCountry(country)).toBe(method);
  });
});

describe('roundPosition', () => {
  it('keeps the position to about 1 km', () => {
    expect(roundPosition({ latitude: 48.856614, longitude: 2.352222 })).toEqual({ latitude: 48.86, longitude: 2.35 });
  });
});
