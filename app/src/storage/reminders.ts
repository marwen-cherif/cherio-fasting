// SQLite storage of Reminders. Rows are ready for sync (ADR-0001): deleting sets the deleted flag.
// Fixed times are stored as minutes of the day, in a JSON array.
import { randomUUID } from 'expo-crypto';
import type { Reminder } from '../engine/reminders';
import { db } from './db';

type Row = { id: string; label: string; period: Reminder['period']; paused: number; every_minutes: number | null; times: string | null };

export async function loadReminders(): Promise<Reminder[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM reminders WHERE deleted = 0 ORDER BY label');
  return rows.map((r) => {
    const base = { id: r.id, label: r.label, period: r.period, paused: r.paused === 1 };
    return r.every_minutes !== null
      ? { ...base, every: { minutes: r.every_minutes } }
      : { ...base, times: (JSON.parse(r.times!) as number[]).map((m) => ({ hour: Math.floor(m / 60), minute: m % 60 })) };
  });
}

/** Creates the Reminder (an empty id gets a new UUID) or replaces it. */
export async function saveReminder(reminder: Reminder, now = new Date()): Promise<void> {
  await (await db()).runAsync(
    `INSERT OR REPLACE INTO reminders (id, label, period, paused, every_minutes, times, updated_at, deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    reminder.id || randomUUID(),
    reminder.label,
    reminder.period,
    reminder.paused ? 1 : 0,
    'every' in reminder ? reminder.every.minutes : null,
    'times' in reminder ? JSON.stringify([...new Set(reminder.times.map((t) => t.hour * 60 + t.minute))].sort((a, b) => a - b)) : null,
    now.getTime(),
  );
}

export async function deleteReminder(id: string, now = new Date()): Promise<void> {
  await (await db()).runAsync('UPDATE reminders SET deleted = 1, updated_at = ? WHERE id = ?', now.getTime(), id);
}
