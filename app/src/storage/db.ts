import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

// Each entry migrates the schema by one version (tracked with PRAGMA user_version). Append only.
const MIGRATIONS = [
  `CREATE TABLE plan_versions (
    id TEXT PRIMARY KEY NOT NULL,
    protocol TEXT NOT NULL,
    eating_window_start_minutes INTEGER NOT NULL,
    eating_window_minutes INTEGER NOT NULL,
    days TEXT NOT NULL,
    effective_from INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE TABLE fast_statuses (
    id TEXT PRIMARY KEY NOT NULL,
    fast_start INTEGER NOT NULL,
    status TEXT NOT NULL,
    broken_at INTEGER,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE fast_overrides (
    id TEXT PRIMARY KEY NOT NULL,
    planned_start INTEGER NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE reminders (
    id TEXT PRIMARY KEY NOT NULL,
    label TEXT NOT NULL,
    period TEXT NOT NULL,
    paused INTEGER NOT NULL,
    every_minutes INTEGER,
    times TEXT,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE ramadan_periods (
    id TEXT PRIMARY KEY NOT NULL,
    hijri_year INTEGER NOT NULL,
    start TEXT NOT NULL,
    days INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE fasts (
    id TEXT PRIMARY KEY NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER,
    updated_at INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );`,
];

let opening: Promise<SQLiteDatabase> | undefined;

export function db(): Promise<SQLiteDatabase> {
  opening ??= (async () => {
    const database = await openDatabaseAsync('cherio-fasting.db');
    await database.execAsync('PRAGMA journal_mode = WAL;');
    const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    for (let v = row?.user_version ?? 0; v < MIGRATIONS.length; v++) {
      await database.withTransactionAsync(async () => {
        await database.execAsync(MIGRATIONS[v]);
        await database.execAsync(`PRAGMA user_version = ${v + 1}`);
      });
    }
    return database;
  })();
  return opening;
}
