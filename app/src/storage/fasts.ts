// SQLite storage of the manual Fasts. Rows are ready for sync (ADR-0001): a deletion sets the deleted flag.
import { randomUUID } from 'expo-crypto';
import { fromPlanHistory, type ManualFast } from '../engine/fasts';
import { rescheduleNotifications } from '../notifications';
import { db } from './db';
import { loadOverrides } from './overrides';
import { loadPlanVersions } from './plans';
import { loadRamadanContext } from './ramadan';
import { loadDeclaredStatuses } from './statuses';

const IMPORTED = 'fasts.imported';
let importing: Promise<void> | undefined;

/**
 * Copies the Fasts lived with the old Plan into manual Fasts, once (design.md, D3). The ids come from the
 * planned starts and existing rows are kept, so a second copy, here or on a synced phone, adds nothing.
 * Without a Plan nor Ramadan yet (a new phone before its first pull), it waits for a later launch.
 */
async function importPlanHistory(): Promise<void> {
  const database = await db();
  if (await database.getFirstAsync('SELECT 1 FROM settings WHERE key = ?', IMPORTED)) return;
  const [versions, overrides, declared, ramadan] = await Promise.all([
    loadPlanVersions(),
    loadOverrides(),
    loadDeclaredStatuses(),
    loadRamadanContext(),
  ]);
  if (versions.length === 0 && !ramadan) return;
  const now = Date.now();
  const copies = fromPlanHistory(versions, overrides, declared, new Date(now), ramadan ?? undefined);
  await database.withTransactionAsync(async () => {
    // A Fast already in progress here (started on another phone) wins over the Plan's.
    const inProgress = await database.getFirstAsync('SELECT 1 FROM fasts WHERE deleted = 0 AND end_at IS NULL');
    for (const f of copies.filter((c) => c.end || !inProgress)) {
      await database.runAsync(
        'INSERT OR IGNORE INTO fasts (id, start_at, end_at, updated_at, deleted) VALUES (?, ?, ?, ?, 0)',
        f.id,
        f.start.getTime(),
        f.end?.getTime() ?? null,
        now,
      );
    }
    await database.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)', IMPORTED, 'true', now);
  });
}

type Row = { id: string; start_at: number; end_at: number | null };

export async function loadFasts(): Promise<ManualFast[]> {
  // Retried at the next load if it failed.
  await (importing ??= importPlanHistory().catch((e) => {
    importing = undefined;
    console.warn('Plan history not copied', e);
  }));
  const rows = await (await db()).getAllAsync<Row>('SELECT id, start_at, end_at FROM fasts WHERE deleted = 0 ORDER BY start_at');
  return rows.map((r) => ({ id: r.id, start: new Date(r.start_at), end: r.end_at === null ? undefined : new Date(r.end_at) }));
}

/** Creates or replaces a Fast. Check it with fastError first. A Fast deleted meanwhile (by sync) stays deleted. */
export async function saveFast(fast: ManualFast, now = new Date()): Promise<void> {
  await (
    await db()
  ).runAsync(
    `INSERT INTO fasts (id, start_at, end_at, updated_at, deleted) VALUES (?, ?, ?, ?, 0)
     ON CONFLICT(id) DO UPDATE SET start_at = excluded.start_at, end_at = excluded.end_at, updated_at = excluded.updated_at
     WHERE deleted = 0`,
    fast.id,
    fast.start.getTime(),
    fast.end?.getTime() ?? null,
    now.getTime(),
  );
  rescheduleNotifications();
}

/** A new Fast, not saved yet, with a fresh id. */
export const newFast = (start: Date, end?: Date): ManualFast => ({ id: randomUUID(), start, end });

export async function deleteFast(id: string, now = new Date()): Promise<void> {
  await (await db()).runAsync('UPDATE fasts SET deleted = 1, updated_at = ? WHERE id = ?', now.getTime(), id);
  rescheduleNotifications();
}
