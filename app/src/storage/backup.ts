// Thin adapter: reads and writes the backup file and the SQLite tables. The format and the merge are in
// backupFormat.ts.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ENTITIES, parseBackup, rowsToWrite, toBackupJson, type Column, type Row, type Tables } from './backupFormat';
import { db } from './db';

/** One query per declared entity, as an object keyed by table. */
async function perTable<T>(query: (table: string) => string, map: (rows: any[]) => T): Promise<Record<string, T>> {
  const database = await db();
  const entries = await Promise.all(
    ENTITIES.map(async ({ table }) => [table, map(await database.getAllAsync(query(table)))] as const),
  );
  return Object.fromEntries(entries);
}

const readTables = (): Promise<Tables> => perTable((t) => `SELECT * FROM ${t}`, (rows: Row[]) => rows);

const schema = (): Promise<Record<string, Column[]>> =>
  perTable(
    (t) => `PRAGMA table_info(${t})`,
    (cols: { name: string; type: string; notnull: number; dflt_value: string | null }[]) =>
      cols.map((c) => ({ name: c.name, type: c.type, notnull: c.notnull === 1, hasDefault: c.dflt_value !== null })),
  );

/** Writes every stored row to a JSON file and opens the share sheet to save it anywhere. */
export async function exportBackup(now = new Date()): Promise<void> {
  const file = new File(Paths.cache, `cherio-fasting-${now.toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(toBackupJson(await readTables(), now));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Sauvegarde Cherio Fasting' });
}

export type ImportResult = { canceled: true } | { error: string } | { written: number };

/** Lets the user pick a backup file and merges it. A refused file changes nothing. */
export async function importBackup(now = new Date()): Promise<ImportResult> {
  // Any file: Drive and others often report a .json as text/plain or octet-stream. parseBackup checks it.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return { canceled: true };
  const parsed = parseBackup(await new File(picked.assets[0].uri).text(), await schema());
  if ('error' in parsed) return parsed;

  const database = await db();
  let written = 0;
  await database.withTransactionAsync(async () => {
    const writes = rowsToWrite(await readTables(), parsed.tables, now);
    for (const [table, rows] of Object.entries(writes)) {
      for (const row of rows) {
        // Table and column names were checked against the schema by parseBackup.
        const names = Object.keys(row);
        await database.runAsync(
          `INSERT OR REPLACE INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
          names.map((n) => row[n]),
        );
        written++;
      }
    }
  });
  return { written };
}
