// SQLite storage of Plan versions. Rows carry a device-generated UUID, updated_at and a deleted flag,
// ready for sync (ADR-0001). Saving a Plan adds a version; it never rewrites past ones.
import { randomUUID } from 'expo-crypto';
import type { ProtocolId } from '../engine/protocols';
import { effectiveFromForNewPlan, startAfterPreviousFast, type Plan, type PlanVersion } from '../engine/schedule';
import { db } from './db';
import { loadOverrides, writeOverride } from './overrides';
import { loadDeclaredStatuses } from './statuses';
import { loadRamadanContext } from './ramadan';

export type StoredPlanVersion = PlanVersion & { protocol: ProtocolId };

type Row = {
  protocol: ProtocolId;
  eating_window_start_minutes: number;
  eating_window_minutes: number;
  days: string;
  effective_from: number;
};

export async function loadPlanVersions(): Promise<StoredPlanVersion[]> {
  const rows = await (await db()).getAllAsync<Row>(
    'SELECT * FROM plan_versions WHERE deleted = 0 ORDER BY effective_from',
  );
  return rows.map((r) => ({
    protocol: r.protocol,
    effectiveFrom: new Date(r.effective_from),
    plan: {
      eatingWindowStart: { hour: Math.floor(r.eating_window_start_minutes / 60), minute: r.eating_window_start_minutes % 60 },
      eatingWindowMinutes: r.eating_window_minutes,
      days: JSON.parse(r.days),
    },
  }));
}

export async function savePlan(protocol: ProtocolId, plan: Plan, now = new Date()): Promise<void> {
  const database = await db();
  const [versions, overrides, declared] = await Promise.all([loadPlanVersions(), loadOverrides(), loadDeclaredStatuses()]);
  const ramadan = (await loadRamadanContext()) ?? undefined;
  const effectiveFrom = effectiveFromForNewPlan(versions, plan, now, overrides, ramadan, declared);
  // The new Plan replaces every version that has not taken effect yet, and any that takes effect after it
  // (a Plan saved a moment earlier, when the new one takes over with its Fast already on).
  const replaced = (from: Date) => from > now || from >= effectiveFrom;
  // A new Plan can take over with its Fast already on: it then starts when the previous Fast ended.
  const moved = startAfterPreviousFast(
    [...versions.filter((v) => !replaced(v.effectiveFrom)), { plan, effectiveFrom }],
    now,
    overrides.filter((o) => o.plannedStart < effectiveFrom),
    ramadan,
    declared,
  );
  await database.withTransactionAsync(async () => {
    await database.runAsync(
      'UPDATE plan_versions SET deleted = 1, updated_at = ? WHERE deleted = 0 AND (effective_from > ? OR effective_from >= ?)',
      now.getTime(),
      now.getTime(),
      effectiveFrom.getTime(),
    );
    // The new Plan owns the Fasts from effectiveFrom on: their single-day changes no longer apply.
    await database.runAsync(
      'UPDATE fast_overrides SET deleted = 1, updated_at = ? WHERE deleted = 0 AND planned_start >= ?',
      now.getTime(),
      effectiveFrom.getTime(),
    );
    await database.runAsync(
      `INSERT INTO plan_versions
        (id, protocol, eating_window_start_minutes, eating_window_minutes, days, effective_from, updated_at, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      randomUUID(),
      protocol,
      plan.eatingWindowStart.hour * 60 + plan.eatingWindowStart.minute,
      plan.eatingWindowMinutes,
      JSON.stringify([...plan.days].sort((a, b) => a - b)),
      effectiveFrom.getTime(),
      now.getTime(),
    );
    if (moved) await writeOverride(database, moved, now);
  });
}
