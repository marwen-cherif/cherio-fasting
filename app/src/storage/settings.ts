// Per-device settings, one row per key with a JSON value.
import type { NotificationKind, NotificationSettings } from '../engine/notifications';
import { DEFAULT_IMSAK_OFFSET_MINUTES, PRAYER_METHODS, roundPosition, type Position, type PrayerMethod } from '../engine/prayerTimes';
import { db } from './db';

const key = (kind: NotificationKind) => `notifications.${kind}`;
const DEFAULTS: NotificationSettings = { fastStart: true, fastEnd: true, eatingWindowEnding: true };

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  const rows = await (await db()).getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key LIKE 'notifications.%'",
  );
  const settings = { ...DEFAULTS };
  for (const kind of Object.keys(DEFAULTS) as NotificationKind[]) {
    const row = rows.find((r) => r.key === key(kind));
    if (row) settings[kind] = JSON.parse(row.value);
  }
  return settings;
}

export async function saveNotificationSetting(kind: NotificationKind, enabled: boolean): Promise<void> {
  await save(key(kind), enabled);
}

/** Where the user is, rounded to about 1 km. Only the current one is kept: saving replaces it. */
export type Place = Position & { name: string; country: string | null };
export type PrayerSettings = { place?: Place; method?: PrayerMethod; imsakOffsetMinutes: number };

const isPlace = (v: unknown): v is Place => {
  const p = v as Place;
  return (
    typeof p?.latitude === 'number' &&
    typeof p.longitude === 'number' &&
    typeof p.name === 'string' &&
    (p.country === null || typeof p.country === 'string')
  );
};

export async function loadPrayerSettings(): Promise<PrayerSettings> {
  const rows = await (await db()).getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key LIKE 'prayer.%'",
  );
  const value = (k: string): unknown => {
    const row = rows.find((r) => r.key === `prayer.${k}`);
    return row && JSON.parse(row.value);
  };
  // An imported backup only guarantees valid JSON: anything else falls back to the default.
  const [place, method, offset] = [value('place'), value('method'), value('imsakOffsetMinutes')];
  return {
    place: isPlace(place) ? place : undefined,
    method: typeof method === 'string' && Object.hasOwn(PRAYER_METHODS, method) ? (method as PrayerMethod) : undefined,
    imsakOffsetMinutes:
      typeof offset === 'number' && Number.isInteger(offset) && offset >= 0 && offset <= MAX_IMSAK_OFFSET_MINUTES
        ? offset
        : DEFAULT_IMSAK_OFFSET_MINUTES,
  };
}

/** `null` method: chosen from the country again. */
export async function savePrayerSetting<K extends Exclude<keyof PrayerSettings, 'place'>>(
  key: K,
  value: PrayerSettings[K] | null,
): Promise<void> {
  await save(`prayer.${key}`, value ?? null);
}

export async function savePlace(place: Place): Promise<void> {
  await save('prayer.place', { ...place, ...roundPosition(place) });
}

export const MAX_IMSAK_OFFSET_MINUTES = 60;

async function save(key: string, value: unknown) {
  await (await db()).runAsync(
    'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
    key,
    JSON.stringify(value),
    Date.now(),
  );
}
