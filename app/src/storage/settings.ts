// Per-device settings, one row per key with a JSON value.
import { DEFAULT_SUHOOR_MINUTES, type NotificationKind, type NotificationSettings } from '../engine/notifications';
import { DEFAULT_IMSAK_OFFSET_MINUTES, PRAYER_METHODS, roundPosition, type Position, type PrayerMethod } from '../engine/prayerTimes';
import { db } from './db';

const key = (name: NotificationKind | 'suhoorMinutes') => `notifications.${name}`;
// The old switches of the Plan notifications (fastStart, fastEnd, eatingWindowEnding) stay stored, unread.
const SWITCHES: Record<NotificationKind, boolean> = { suhoor: true, iftar: true };
export const SUHOOR_MINUTES_CHOICES = [15, 30, 45, 60] as const;

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  const rows = await (await db()).getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key LIKE 'notifications.%'",
  );
  const value = (k: NotificationKind | 'suhoorMinutes'): unknown => {
    const row = rows.find((r) => r.key === key(k));
    return row && JSON.parse(row.value);
  };
  const settings: NotificationSettings = { ...SWITCHES, suhoorMinutes: DEFAULT_SUHOOR_MINUTES };
  // An imported backup only guarantees valid JSON: anything else keeps the default.
  for (const kind of Object.keys(SWITCHES) as NotificationKind[]) {
    const v = value(kind);
    if (typeof v === 'boolean') settings[kind] = v;
  }
  const minutes = value('suhoorMinutes');
  if (SUHOOR_MINUTES_CHOICES.some((m) => m === minutes)) settings.suhoorMinutes = minutes as number;
  return settings;
}

export async function saveNotificationSetting(kind: NotificationKind, enabled: boolean): Promise<void> {
  await save(key(kind), enabled);
}

export async function saveSuhoorMinutes(minutes: number): Promise<void> {
  await save(key('suhoorMinutes'), minutes);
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

/** This phone's sync with the server: never exported nor synced itself (`sync.` keys, isLocalOnly). */
export type SyncState = {
  /** The server's database the cursor belongs to (see /sync/pull). */
  server?: string;
  cursor: number;
  /** This phone's clock just before the last push read the rows: later writes are pushed next. */
  pushedUpTo: number;
  lastSuccess?: number;
  /** Why the last sync failed, cleared by a success. */
  lastError?: string;
};

export async function loadSyncState(): Promise<SyncState> {
  const rows = await (await db()).getAllAsync<{ key: string; value: string }>("SELECT key, value FROM settings WHERE key LIKE 'sync.%'");
  const value = (k: string): unknown => JSON.parse(rows.find((r) => r.key === `sync.${k}`)?.value ?? 'null');
  const number = (k: string) => {
    const v = value(k);
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  };
  const text = (k: string) => {
    const v = value(k);
    return typeof v === 'string' ? v : undefined;
  };
  return {
    server: text('server'),
    cursor: number('cursor') ?? 0,
    pushedUpTo: number('pushedUpTo') ?? 0,
    lastSuccess: number('lastSuccess'),
    lastError: text('lastError'),
  };
}

export async function saveSyncState(state: Partial<SyncState>): Promise<void> {
  for (const [k, v] of Object.entries(state)) await save(`sync.${k}`, v);
}

async function save(key: string, value: unknown) {
  await (await db()).runAsync(
    'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
    key,
    JSON.stringify(value),
    Date.now(),
  );
}

/** The Daily goal, in hours: 12 to 24, 16 by default (design.md, D8). */
export const GOAL_CHOICES = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] as const;
export const DEFAULT_GOAL_HOURS = 16;

export async function loadGoalHours(): Promise<number> {
  const row = await (await db()).getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'fasts.goalHours'");
  const v: unknown = row && JSON.parse(row.value);
  // An imported backup only guarantees valid JSON: anything else keeps the default.
  return GOAL_CHOICES.some((g) => g === v) ? (v as number) : DEFAULT_GOAL_HOURS;
}

export const saveGoalHours = (hours: number) => save('fasts.goalHours', hours);
