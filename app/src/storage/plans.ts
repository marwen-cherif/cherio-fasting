// SQLite storage of the old Plan versions, read only to copy the Fasts they produced (design.md, D3).
// The rows stay in the backup and the sync (ADR-0001).
import type { PlanVersion } from '../engine/schedule';
import { db } from './db';

type Row = {
  eating_window_start_minutes: number;
  eating_window_minutes: number;
  days: string;
  effective_from: number;
};

export async function loadPlanVersions(): Promise<PlanVersion[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM plan_versions WHERE deleted = 0 ORDER BY effective_from');
  return rows.map((r) => ({
    effectiveFrom: new Date(r.effective_from),
    plan: {
      eatingWindowStart: { hour: Math.floor(r.eating_window_start_minutes / 60), minute: r.eating_window_start_minutes % 60 },
      eatingWindowMinutes: r.eating_window_minutes,
      days: JSON.parse(r.days),
    },
  }));
}
