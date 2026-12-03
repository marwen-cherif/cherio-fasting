// Records of every stored entity, as a backup file and as sync changes: pure TypeScript, no Expo. Every
// stored row is sent as is, and a merge keeps, record by record, the version with the latest updated_at
// (a row marked deleted is a version too).

export type Value = string | number | null;
export type Row = Record<string, Value>;
export type Tables = Record<string, Row[]>;
/** A column as `PRAGMA table_info` describes it. */
export type Column = { name: string; type: string; notnull: boolean; hasDefault: boolean };

type Entity = {
  table: string;
  key: string;
  /** Column that identifies the thing the row is about: only one active row may have each value. */
  unique?: string;
  /** Checks what the column types cannot, so an imported row never breaks the app when read. */
  valid?: (row: Row) => boolean;
};

const jsonOk = (text: Value) => {
  try {
    JSON.parse(String(text));
    return true;
  } catch {
    return false;
  }
};
const isDays = (text: Value) => {
  if (!jsonOk(text)) return false;
  const days: unknown = JSON.parse(String(text));
  return Array.isArray(days) && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
};

const isMinutesOfDay = (text: Value) => {
  if (!jsonOk(text)) return false;
  const minutes: unknown = JSON.parse(String(text));
  return Array.isArray(minutes) && minutes.length > 0 && minutes.every((m) => Number.isInteger(m) && m >= 0 && m < 1440);
};

/** Every stored entity. Declare a new one here: export and import pick it up. */
export const ENTITIES: Entity[] = [
  { table: 'plan_versions', key: 'id', unique: 'effective_from', valid: (r) => isDays(r.days) },
  {
    table: 'fast_statuses',
    key: 'id',
    unique: 'fast_start',
    valid: (r) => r.status === 'skipped' || (r.status === 'broken' && typeof r.broken_at === 'number'),
  },
  { table: 'fast_overrides', key: 'id', unique: 'planned_start', valid: (r) => Number(r.end_at) > Number(r.start_at) },
  { table: 'settings', key: 'key', valid: (r) => jsonOk(r.value) },
  {
    table: 'reminders',
    key: 'id',
    valid: (r) =>
      String(r.label).trim() !== '' &&
      (r.paused === 0 || r.paused === 1) &&
      (r.period === 'fast' || r.period === 'eating') &&
      (r.every_minutes === null ? isMinutesOfDay(r.times) : Number(r.every_minutes) > 0 && r.times === null),
  },
  {
    table: 'ramadan_periods',
    key: 'id',
    unique: 'hijri_year',
    valid: (r) => (r.days === 29 || r.days === 30) && /^\d{4}-\d{2}-\d{2}$/.test(String(r.start)),
  },
  { table: 'fasts', key: 'id', valid: (r) => r.end_at === null || Number(r.end_at) > Number(r.start_at) },
];

const FORMAT = 'cherio-fasting';
const VERSION = 1;

export function toBackupJson(tables: Tables, now: Date): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: now.toISOString(), tables });
}

const newest = (a: Row, b: Row) => (Number(b.updated_at) > Number(a.updated_at) ? b : a);

/** The latest row for each value of `column`. */
function latestBy(rows: Iterable<Row>, column: string): Map<Value, Row> {
  const out = new Map<Value, Row>();
  for (const r of rows) {
    const other = out.get(r[column]);
    out.set(r[column], other ? newest(other, r) : r);
  }
  return out;
}

/**
 * The rows to write so the store holds, for each record, its latest version. Where an entity allows only
 * one active row per thing (one status per Fast), the older active ones are marked deleted at `now`.
 */
export function rowsToWrite(current: Tables, incoming: Tables, now: Date): Tables {
  return Object.fromEntries(
    ENTITIES.map(({ table, key, unique }) => {
      const stored = latestBy(current[table] ?? [], key);
      const writes = new Map(
        [...latestBy(incoming[table] ?? [], key)].filter(([k, r]) => !stored.has(k) || newest(stored.get(k)!, r) === r),
      );
      if (unique) {
        // `deleted` may be missing from an imported row: the column then defaults to 0.
        const active = [...new Map([...stored, ...writes]).values()].filter((r) => !r.deleted);
        const winners = new Set(latestBy(active, unique).values());
        for (const r of active) if (!winners.has(r)) writes.set(r[key], { ...r, deleted: 1, updated_at: now.getTime() });
      }
      return [table, [...writes.values()]];
    }),
  );
}

const typeOk = (value: Value, column: Column) =>
  value === null ? !column.notnull : column.type === 'INTEGER' ? Number.isInteger(value) : typeof value === 'string';

/** Why a backup or pulled changes are refused; the app writes the text. */
export type BackupError =
  | { code: 'notJson' | 'notBackup' }
  | { code: 'version'; version: string; supported: number }
  | { code: 'unknownContent' | 'malformed'; table: string };

/** `columns` describes each table: a row is refused unless it fits the schema exactly. */
export function parseBackup(text: string, columns: Record<string, Column[]>): { tables: Tables } | { error: BackupError } {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { error: { code: 'notJson' } };
  }
  if (!isObject(file) || file.format !== FORMAT || !isObject(file.tables)) {
    return { error: { code: 'notBackup' } };
  }
  if (file.version !== VERSION) {
    return { error: { code: 'version', version: String(file.version), supported: VERSION } };
  }
  return validTables(file.tables, columns);
}

/** Settings about this phone's own sync: never exported, imported, pushed or pulled. */
export const isLocalOnly = (table: string, row: Row) => table === 'settings' && String(row.key).startsWith('sync.');

/** Rows of declared entities that fit the schema exactly, or the reason they are refused. */
function validTables(raw: Record<string, unknown>, columns: Record<string, Column[]>): { tables: Tables } | { error: BackupError } {
  const tables: Tables = {};
  for (const [table, rows] of Object.entries(raw)) {
    const entity = ENTITIES.find((e) => e.table === table);
    const schema = columns[table];
    if (!entity || !schema || !Array.isArray(rows)) return { error: { code: 'unknownContent', table } };
    const fits = (row: unknown): row is Row =>
      isObject(row) &&
      Object.keys(row).every((c) => schema.some((s) => s.name === c)) &&
      schema.every((s) => (s.name in row ? typeOk(row[s.name] as Value, s) : !s.notnull || s.hasDefault)) &&
      typeof row.updated_at === 'number' &&
      (entity.valid?.(row as Row) ?? true);
    if (!rows.every(fits)) return { error: { code: 'malformed', table } };
    tables[table] = (rows as Row[]).filter((row) => !isLocalOnly(table, row));
  }
  return { tables };
}

export type Change = { entity: string; row: Row };

/**
 * The rows written since `since`, a time of this phone's clock taken just before the previous push read
 * the rows, as sync changes in batches. A row written at that very moment goes again: a second push of
 * the same version changes nothing on the server.
 */
export function changesToPush(tables: Tables, since: number, batchSize = 500): Change[][] {
  const changes = ENTITIES.flatMap(({ table }) =>
    (tables[table] ?? [])
      .filter((row) => Number(row.updated_at) >= since && !isLocalOnly(table, row))
      .map((row) => ({ entity: table, row })),
  );
  const batches: Change[][] = [];
  for (let i = 0; i < changes.length; i += batchSize) batches.push(changes.slice(i, i + batchSize));
  return batches;
}

/** The changes a pull returns, checked with the same rules as a backup file. */
export function changesToTables(changes: Change[], columns: Record<string, Column[]>): { tables: Tables } | { error: BackupError } {
  const raw: Record<string, unknown[]> = {};
  for (const c of changes) (raw[c.entity] ??= []).push(c.row);
  return validTables(raw, columns);
}


const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
