// Thin adapter: the backup file, on top of the stored records (records.ts, backupFormat.ts).
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from '../i18n';
import { parseBackup, toBackupJson, type BackupError } from './backupFormat';
import { mergeTables, readTables, schema } from './records';
import { saveSyncState } from './settings';

/** Writes every stored row to a JSON file and opens the share sheet to save it anywhere. */
export async function exportBackup(now = new Date()): Promise<void> {
  const file = new File(Paths.cache, `cherio-fasting-${now.toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(toBackupJson(await readTables(), now));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t('settings.shareTitle') });
}

export type ImportResult = { canceled: true } | { error: BackupError } | { written: number };

/** Lets the user pick a backup file and merges it. A refused file changes nothing. */
export async function importBackup(now = new Date()): Promise<ImportResult> {
  // Any file: Drive and others often report a .json as text/plain or octet-stream. parseBackup checks it.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return { canceled: true };
  const parsed = parseBackup(await new File(picked.assets[0].uri).text(), await schema());
  if ('error' in parsed) return parsed;

  const written = await mergeTables(parsed.tables, now);
  // The imported rows may be older than the last push: send them all to the server again.
  await saveSyncState({ pushedUpTo: 0 });
  return { written };
}
