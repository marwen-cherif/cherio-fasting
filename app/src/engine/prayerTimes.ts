// Prayer times computed offline with `adhan`: pure TypeScript, no Expo.
import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes } from 'adhan';

export type Position = { latitude: number; longitude: number };

const angles = (fajr: number, isha: number, maghribMinutes = 0) => () => {
  const params = new CalculationParameters('Other', fajr, isha);
  params.methodAdjustments.maghrib = maghribMinutes;
  return params;
};

/** The calculation methods offered, with the label shown in the settings. */
export const PRAYER_METHODS = {
  uoif: { label: 'UOIF (12°)', params: angles(12, 12) },
  morocco: { label: 'Maroc (Habous)', params: angles(19, 17, 5) },
  algeria: { label: 'Algérie', params: angles(18, 17) },
  tunisia: { label: 'Tunisie', params: angles(18, 18) },
  mwl: { label: 'Muslim World League', params: CalculationMethod.MuslimWorldLeague },
} as const;
export type PrayerMethod = keyof typeof PRAYER_METHODS;

export const DEFAULT_IMSAK_OFFSET_MINUTES = 10;

const BY_COUNTRY: Record<string, PrayerMethod> = { FR: 'uoif', MA: 'morocco', DZ: 'algeria', TN: 'tunisia' };

/** The method used where the user is (ISO 3166 code), when they have not chosen one. */
export const methodForCountry = (isoCountryCode: string | null | undefined): PrayerMethod =>
  BY_COUNTRY[isoCountryCode?.toUpperCase() ?? ''] ?? 'mwl';

/** Two decimals: about 1 km, all the precision prayer times need. */
export const roundPosition = ({ latitude, longitude }: Position): Position => ({
  latitude: Math.round(latitude * 100) / 100,
  longitude: Math.round(longitude * 100) / 100,
});

/** Imsak, fajr and maghrib of the local calendar day of `date`. */
export function prayerTimes(position: Position, date: Date, method: PrayerMethod, imsakOffsetMinutes: number) {
  const times = new PrayerTimes(new Coordinates(position.latitude, position.longitude), date, PRAYER_METHODS[method].params());
  return { imsak: new Date(times.fajr.getTime() - imsakOffsetMinutes * 60_000), fajr: times.fajr, maghrib: times.maghrib };
}
