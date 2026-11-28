// SQLite storage of the new hours given to a single Fast. The Plan is never touched. Rows are ready for
// sync (ADR-0001): replacing an override sets the deleted flag on the old row.
import { randomUUID } from 'expo-crypto';
import type { FastOverride } from '../engine/schedule';
import type { SQLiteDatabase } from 'expo-sqlite';
import { db } from './db';

type Row = { planned_start: number; start_at: number; end_at: number };

export async function loadOverrides(): Promise<FastOverride[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM fast_overrides WHERE deleted = 0');
  return rows.map((r) => ({ plannedStart: new Date(r.planned_start), start: new Date(r.start_at), end: new Date(r.end_at) }));
}

/** Saves new hours for one Fast, replacing the ones it had. */
export async function saveOverride(override: FastOverride, now = new Date()): Promise<void> {
  const database = await db();
  await database.withTransactionAsync(() => writeOverride(database, override, now));
}

/** The writes of saveOverride, for a caller that already runs a transaction. */
export async function writeOverride(database: SQLiteDatabase, override: FastOverride, now: Date): Promise<void> {
  await database.runAsync(
    'UPDATE fast_overrides SET deleted = 1, updated_at = ? WHERE deleted = 0 AND planned_start = ?',
    now.getTime(),
    override.plannedStart.getTime(),
  );
  await database.runAsync(
    'INSERT INTO fast_overrides (id, planned_start, start_at, end_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0)',
    randomUUID(),
    override.plannedStart.getTime(),
    override.start.getTime(),
    override.end.getTime(),
    now.getTime(),
  );
}
