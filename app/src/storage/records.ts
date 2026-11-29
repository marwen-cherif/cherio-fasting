// Every stored row of the declared entities, read and merged in SQLite. Shared by the backup file and
// the sync with the server; the format and the merge rules are in backupFormat.ts.
import { ENTITIES, isLocalOnly, rowsToWrite, type Column, type Row, type Tables } from './backupFormat';
import { db } from './db';

/** One query per declared entity, as an object keyed by table. */
async function perTable<T>(query: (table: string) => string, map: (table: string, rows: any[]) => T): Promise<Record<string, T>> {
  const database = await db();
  const entries = await Promise.all(
    ENTITIES.map(async ({ table }) => [table, map(table, await database.getAllAsync(query(table)))] as const),
  );
  return Object.fromEntries(entries);
}

/** Every row, without this phone's own sync state. */
export const readTables = (): Promise<Tables> =>
  perTable((t) => `SELECT * FROM ${t}`, (table, rows: Row[]) => rows.filter((row) => !isLocalOnly(table, row)));

export const schema = (): Promise<Record<string, Column[]>> =>
  perTable(
    (t) => `PRAGMA table_info(${t})`,
    (_, cols: { name: string; type: string; notnull: number; dflt_value: string | null }[]) =>
      cols.map((c) => ({ name: c.name, type: c.type, notnull: c.notnull === 1, hasDefault: c.dflt_value !== null })),
  );

/** Merges checked rows in one transaction: the latest version of each record wins. Returns how many were written. */
export async function mergeTables(incoming: Tables, now: Date): Promise<number> {
  const database = await db();
  let written = 0;
  await database.withTransactionAsync(async () => {
    const writes = rowsToWrite(await readTables(), incoming, now);
    for (const [table, rows] of Object.entries(writes)) {
      for (const row of rows) {
        // Table and column names were checked against the schema (parseBackup, changesToTables).
        const names = Object.keys(row);
        await database.runAsync(
          `INSERT OR REPLACE INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
          names.map((n) => row[n]),
        );
        written++;
      }
    }
  });
  return written;
}
