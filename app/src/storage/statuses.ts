// SQLite storage of the statuses once declared on Fasts of the old Plan (Broken, Skipped), read only: they
// decide which Fasts are copied (design.md, D3) and feed the Ramadan summaries.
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
