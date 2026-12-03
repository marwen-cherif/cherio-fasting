import { changesToPush, changesToTables, parseBackup, rowsToWrite, toBackupJson, type Column, type Tables } from './backupFormat';

// The schema of storage/db.ts, as PRAGMA table_info gives it.
const col = (name: string, type: 'INTEGER' | 'TEXT', notnull = true, hasDefault = false): Column => ({ name, type, notnull, hasDefault });
const COLUMNS = {
  plan_versions: [
    col('id', 'TEXT'),
    col('protocol', 'TEXT'),
    col('eating_window_start_minutes', 'INTEGER'),
    col('eating_window_minutes', 'INTEGER'),
    col('days', 'TEXT'),
    col('effective_from', 'INTEGER'),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
  settings: [col('key', 'TEXT'), col('value', 'TEXT'), col('updated_at', 'INTEGER')],
  fast_statuses: [
    col('id', 'TEXT'),
    col('fast_start', 'INTEGER'),
    col('status', 'TEXT'),
    col('broken_at', 'INTEGER', false),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
  fast_overrides: [
    col('id', 'TEXT'),
    col('planned_start', 'INTEGER'),
    col('start_at', 'INTEGER'),
    col('end_at', 'INTEGER'),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
  reminders: [
    col('id', 'TEXT'),
    col('label', 'TEXT'),
    col('period', 'TEXT'),
    col('paused', 'INTEGER'),
    col('every_minutes', 'INTEGER', false),
    col('times', 'TEXT', false),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
  ramadan_periods: [
    col('id', 'TEXT'),
    col('hijri_year', 'INTEGER'),
    col('start', 'TEXT'),
    col('days', 'INTEGER'),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
  fasts: [
    col('id', 'TEXT'),
    col('start_at', 'INTEGER'),
    col('end_at', 'INTEGER', false),
    col('updated_at', 'INTEGER'),
    col('deleted', 'INTEGER', true, true),
  ],
};
const plan = {
  id: 'p1',
  protocol: 'omad',
  eating_window_start_minutes: 1140,
  eating_window_minutes: 60,
  days: '[1,2]',
  effective_from: 100,
  updated_at: 100,
  deleted: 0,
};
const status = { id: 's1', fast_start: 200, status: 'broken', broken_at: 250, updated_at: 300, deleted: 0 };
const DATA: Tables = {
  plan_versions: [plan],
  fast_statuses: [status],
  fast_overrides: [{ id: 'o1', planned_start: 200, start_at: 210, end_at: 400, updated_at: 300, deleted: 1 }],
  settings: [{ key: 'notifications.fastEnd', value: 'false', updated_at: 50 }],
  reminders: [
    { id: 'r1', label: "Boire de l'eau", period: 'fast', paused: 0, every_minutes: 120, times: null, updated_at: 70, deleted: 0 },
    { id: 'r2', label: 'Thé', period: 'eating', paused: 1, every_minutes: null, times: '[1170]', updated_at: 80, deleted: 0 },
  ],
  ramadan_periods: [{ id: 'y1', hijri_year: 1448, start: '2027-02-09', days: 29, updated_at: 90, deleted: 0 }],
  fasts: [
    { id: 'f1', start_at: 100, end_at: 160, updated_at: 60, deleted: 0 },
    // In progress: no end yet.
    { id: 'f2', start_at: 170, end_at: null, updated_at: 60, deleted: 0 },
  ],
};
const EMPTY: Tables = { plan_versions: [], fast_statuses: [], fast_overrides: [], settings: [], reminders: [], ramadan_periods: [], fasts: [] };
const NOW = new Date(1000);
const file = (tables: object, version = 1) => JSON.stringify({ format: 'cherio-fasting', version, tables });

describe('backup', () => {
  it('gives back exactly the same data after an export then an import into an empty app', () => {
    const parsed = parseBackup(toBackupJson(DATA, new Date(0)), COLUMNS);

    expect(parsed).toEqual({ tables: DATA });
    if ('tables' in parsed) expect(rowsToWrite(EMPTY, parsed.tables, NOW)).toEqual(DATA);
  });

  it('keeps, record by record, the version with the latest updated_at', () => {
    const storedDeletion = { ...status, status: 'skipped', updated_at: 500, deleted: 1 };
    const incoming = { ...EMPTY, settings: [{ key: 'notifications.fastEnd', value: 'true', updated_at: 60 }], fast_statuses: [status] };

    // s1 is older than the deletion already stored: the deletion stays.
    expect(rowsToWrite({ ...EMPTY, fast_statuses: [storedDeletion], settings: DATA.settings }, incoming, NOW)).toEqual({
      ...EMPTY,
      settings: [{ key: 'notifications.fastEnd', value: 'true', updated_at: 60 }],
    });
  });

  it('keeps the stored row when both have the same updated_at', () => {
    expect(rowsToWrite(DATA, { ...EMPTY, plan_versions: [{ ...plan, protocol: '16:8' }] }, NOW).plan_versions).toEqual([]);
  });

  it('applies a newer deletion from the file', () => {
    const deleted = { ...plan, updated_at: 900, deleted: 1 };
    expect(rowsToWrite(DATA, { ...EMPTY, plan_versions: [deleted] }, NOW).plan_versions).toEqual([deleted]);
  });

  it('takes the latest version when the file has the same record twice', () => {
    const newer = { ...plan, protocol: '16:8', updated_at: 200 };
    expect(rowsToWrite(EMPTY, { ...EMPTY, plan_versions: [newer, plan] }, NOW).plan_versions).toEqual([newer]);
  });

  it('leaves one active status per Fast: the older one is marked deleted', () => {
    const other = { ...status, id: 's2', status: 'skipped', broken_at: null, updated_at: 400 };

    expect(rowsToWrite({ ...EMPTY, fast_statuses: [status] }, { ...EMPTY, fast_statuses: [other] }, NOW).fast_statuses).toEqual([
      other,
      { ...status, deleted: 1, updated_at: 1000 },
    ]);
  });

  it('leaves one active Ramadan period per Hijri year', () => {
    const [stored] = DATA.ramadan_periods;
    const moved = { ...stored, id: 'y2', start: '2027-02-08', days: 30, updated_at: 95 };

    expect(rowsToWrite({ ...EMPTY, ramadan_periods: [stored] }, { ...EMPTY, ramadan_periods: [moved] }, NOW).ramadan_periods).toEqual([
      moved,
      { ...stored, deleted: 1, updated_at: 1000 },
    ]);
  });

  it('reads a file without an entity declared later as having none of it', () => {
    expect(parseBackup(file({ plan_versions: [plan] }), COLUMNS)).toEqual({ tables: { plan_versions: [plan] } });
  });

  it.each([
    ['not JSON', '{oops', { code: 'notJson' }],
    ['another file', JSON.stringify({ hello: 1 }), { code: 'notBackup' }],
    ['an unknown version', file({}, 2), { code: 'version', version: '2', supported: 1 }],
    ['an unknown entity', file({ users: [] }), { code: 'unknownContent', table: 'users' }],
    ['an unknown column', file({ settings: [{ key: 'k', value: '1', updated_at: 1, 'x); DROP TABLE settings; --': 1 }] }), 'settings'],
    ['a row without updated_at', file({ settings: [{ key: 'k', value: '1' }] }), 'settings'],
    ['text in a date column', file({ plan_versions: [{ ...plan, effective_from: 'abc' }] }), 'plan_versions'],
    ['a missing required column', file({ plan_versions: [{ id: 'p1', updated_at: 1 }] }), 'plan_versions'],
    ['unreadable days', file({ plan_versions: [{ ...plan, days: 'x' }] }), 'plan_versions'],
    ['an unknown status', file({ fast_statuses: [{ ...status, status: 'foo' }] }), 'fast_statuses'],
    ['a Broken without its time', file({ fast_statuses: [{ ...status, broken_at: null }] }), 'fast_statuses'],
    ['a Reminder with no frequency', file({ reminders: [{ ...DATA.reminders[0], every_minutes: null }] }), 'reminders'],
    ['a Ramadan period of 31 days', file({ ramadan_periods: [{ ...DATA.ramadan_periods[0], days: 31 }] }), 'ramadan_periods'],
    ['a Ramadan period without a start date', file({ ramadan_periods: [{ ...DATA.ramadan_periods[0], start: 'soon' }] }), 'ramadan_periods'],
    ['a fast that ends before it starts', file({ fasts: [{ ...DATA.fasts[0], end_at: 90 }] }), 'fasts'],
    ['a fast that ends when it starts', file({ fasts: [{ ...DATA.fasts[0], end_at: 100 }] }), 'fasts'],
    ['a setting that is not JSON', file({ settings: [{ key: 'k', value: 'oops', updated_at: 1 }] }), 'settings'],
  ])('refuses %s, saying why', (_, text, error) => {
    const expected = typeof error === 'string' ? { code: 'malformed', table: error } : error;
    expect(parseBackup(text, COLUMNS)).toEqual({ error: expected });
  });

  describe('sync', () => {
    it('pushes the rows written since the last push, never the local sync state, in batches', () => {
      const tables = {
        ...DATA,
        settings: [...DATA.settings, { key: 'sync.cursor', value: '12', updated_at: 999 }],
      };

      expect(changesToPush(tables, 70, 2)).toEqual([
        [
          { entity: 'plan_versions', row: plan },
          { entity: 'fast_statuses', row: status },
        ],
        [
          { entity: 'fast_overrides', row: DATA.fast_overrides[0] },
          // Written at the very moment of the last push: it may have been read just before, so it goes again.
          { entity: 'reminders', row: DATA.reminders[0] },
        ],
        [
          { entity: 'reminders', row: DATA.reminders[1] },
          { entity: 'ramadan_periods', row: DATA.ramadan_periods[0] },
        ],
      ]);
      expect(changesToPush(tables, 301)).toEqual([]);
    });

    it('checks what the server sends with the same rules as a backup file', () => {
      const changes = [
        { entity: 'reminders', row: DATA.reminders[0] },
        { entity: 'settings', row: DATA.settings[0] },
      ];
      expect(changesToTables(changes, COLUMNS)).toEqual({ tables: { reminders: [DATA.reminders[0]], settings: DATA.settings } });
      expect(changesToTables([{ entity: 'users', row: {} }], COLUMNS)).toEqual({ error: { code: 'unknownContent', table: 'users' } });
      expect(changesToTables([{ entity: 'settings', row: { key: 'k', value: 'oops', updated_at: 1 } }], COLUMNS)).toEqual({
        error: { code: 'malformed', table: 'settings' },
      });
      expect(changesToTables([{ entity: 'settings', row: { key: 'sync.cursor', value: '1', updated_at: 1 } }], COLUMNS)).toEqual({
        tables: { settings: [] },
      });
    });
  });
});
