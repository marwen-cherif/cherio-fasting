// Per-device settings, one row per key with a JSON value.
import type { NotificationKind, NotificationSettings } from '../engine/notifications';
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
  await (await db()).runAsync(
    'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
    key(kind),
    JSON.stringify(enabled),
    Date.now(),
  );
}
