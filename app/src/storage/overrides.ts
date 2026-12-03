// SQLite storage of the new hours once given to a single Fast of the old Plan, read only: they are copied
// with it (design.md, D3) and give the Ramadan summaries their real hours.
import type { FastOverride } from '../engine/schedule';
import { db } from './db';

type Row = { planned_start: number; start_at: number; end_at: number };

export async function loadOverrides(): Promise<FastOverride[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM fast_overrides WHERE deleted = 0');
  return rows.map((r) => ({ plannedStart: new Date(r.planned_start), start: new Date(r.start_at), end: new Date(r.end_at) }));
}
