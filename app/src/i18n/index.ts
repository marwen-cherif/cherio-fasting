// ADR-0004: the app speaks the phone's language, French or English, and English for any other.
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import type { FastError } from '../engine/fasts';
import { HOUR_MS, type Stage } from '../engine/stages';
import { clock, pad } from '../format';
import type { BackupError } from '../storage/backupFormat';
import en from './en';
import fr from './fr';

export const resources = { en: { translation: en }, fr: { translation: fr } } as const;
type Language = keyof typeof resources;

const phoneLocale = () => getLocales()[0];
const phoneLanguage = (): Language => (phoneLocale()?.languageCode === 'fr' ? 'fr' : 'en');

i18n.init({
  resources,
  lng: phoneLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React Native renders plain text, nothing to escape.
  initAsync: false,
});

export const t = i18n.t.bind(i18n);

/** Follows the phone again; Android lets the language change while the app runs. True when it changed. */
export function syncLanguage(): boolean {
  const next = phoneLanguage();
  if (next === i18n.language) return false;
  i18n.changeLanguage(next);
  return true;
}

/** Locale for dates and numbers: the phone's own (en-GB, fr-CA…) when it is in the app's language. */
export const locale = () => {
  const tag = phoneLocale()?.languageTag;
  return tag && phoneLocale()?.languageCode === i18n.language ? tag : i18n.language;
};

/** 90 → "1.5" in English, "1,5" in French: hours, two decimals at most. */
export const hours = (minutes: number) => (Math.round((minutes / 60) * 100) / 100).toLocaleString(locale());

/** Mon 9 March, 19:00 */
export const dayAndClock = (d: Date) =>
  `${d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'long' })}, ${clock(d)}`;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "today", "tomorrow", "yesterday", else "Sat 21 Nov" (with the year when it is not the current one). */
export function relativeDay(d: Date, now: Date): string {
  // Rounded: a day across a DST change lasts 23 or 25 hours.
  const days = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);
  if (days === 0) return t('date.today');
  if (days === 1) return t('date.tomorrow');
  if (days === -1) return t('date.yesterday');
  const year = d.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year });
}

/** Monday 8 February 2027 */
export const longDay = (d: Date) => d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** The text of an error the engine or the backup format returns as a code. */
export function errorText(e: FastError | BackupError): string {
  switch (e.code) {
    case 'overlap':
      return t('errors.overlap', { date: dayAndClock(e.start) });
    case 'version':
      return t('errors.version', { version: e.version, supported: e.supported });
    case 'unknownContent':
    case 'malformed':
      return t(`errors.${e.code}`, { table: e.table });
    default:
      return t(`errors.${e.code}`);
  }
}

/** 16 h 42: a length in hours and minutes, rounded down to the minute. */
export const hm = (ms: number) => {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  return t('common.hm', { h: Math.floor(minutes / 60), m: pad(minutes % 60) });
};

/** "12 h", or "5 days" from two days on: when a Stage is reached. */
export const stageAfter = (s: Stage) => {
  const h = s.afterMs / HOUR_MS;
  return h < 48 ? t('common.hours', { n: h }) : t('stage.days', { n: h / 24 });
};
