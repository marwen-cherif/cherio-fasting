// SQLite storage of the statuses declared on Fasts (Broken, Skipped). Rows are ready for sync (ADR-0001):
// withdrawing a status sets the deleted flag instead of removing the row.
import { randomUUID } from 'expo-crypto';
import type { DeclaredStatus } from '../engine/schedule';
import { db } from './db';

type Row = { fast_start: number; status: DeclaredStatus['status']; broken_at: number | null };

export async function loadDeclaredStatuses(): Promise<DeclaredStatus[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM fast_statuses WHERE deleted = 0');
  return rows.map((r) =>
    r.status === 'broken'
      ? { fastStart: new Date(r.fast_start), status: 'broken', brokenAt: new Date(r.broken_at!) }
      : { fastStart: new Date(r.fast_start), status: 'skipped' },
  );
}

/** Declares a status on a Fast, replacing the one it had. */
export async function declareStatus(declared: DeclaredStatus, now = new Date()): Promise<void> {
  const database = await db();
  await database.withTransactionAsync(async () => {
    await clearStatus(declared.fastStart, now);
    await database.runAsync(
      'INSERT INTO fast_statuses (id, fast_start, status, broken_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0)',
      randomUUID(),
      declared.fastStart.getTime(),
      declared.status,
      declared.status === 'broken' ? declared.brokenAt.getTime() : null,
      now.getTime(),
    );
  });
}

/** Withdraws the status declared on a Fast: it is Completed or in progress again, depending on the time. */
export async function clearStatus(fastStart: Date, now = new Date()): Promise<void> {
  await (await db()).runAsync(
    'UPDATE fast_statuses SET deleted = 1, updated_at = ? WHERE deleted = 0 AND fast_start = ?',
    now.getTime(),
    fastStart.getTime(),
  );
}
