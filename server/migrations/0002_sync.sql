-- One table per synced entity, with the same keys and columns as the app's SQLite tables
-- (app/src/storage/db.ts). `seq` orders the writes: a pull returns the rows written after a cursor.
CREATE SEQUENCE sync_seq;

-- Names this database: a phone that sees another id (database reset or replaced) syncs from scratch.
CREATE TABLE sync_server (id TEXT NOT NULL);
INSERT INTO sync_server (id) VALUES (gen_random_uuid()::text);

CREATE TABLE plan_versions (
    id TEXT PRIMARY KEY,
    protocol TEXT NOT NULL,
    eating_window_start_minutes BIGINT NOT NULL,
    eating_window_minutes BIGINT NOT NULL,
    days TEXT NOT NULL,
    effective_from BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE TABLE fast_statuses (
    id TEXT PRIMARY KEY,
    fast_start BIGINT NOT NULL,
    status TEXT NOT NULL,
    broken_at BIGINT,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE TABLE fast_overrides (
    id TEXT PRIMARY KEY,
    planned_start BIGINT NOT NULL,
    start_at BIGINT NOT NULL,
    end_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE TABLE reminders (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    period TEXT NOT NULL,
    paused BIGINT NOT NULL,
    every_minutes BIGINT,
    times TEXT,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE TABLE ramadan_periods (
    id TEXT PRIMARY KEY,
    hijri_year BIGINT NOT NULL,
    start TEXT NOT NULL,
    days BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE INDEX plan_versions_seq ON plan_versions (seq);
CREATE INDEX settings_seq ON settings (seq);
CREATE INDEX fast_statuses_seq ON fast_statuses (seq);
CREATE INDEX fast_overrides_seq ON fast_overrides (seq);
CREATE INDEX reminders_seq ON reminders (seq);
CREATE INDEX ramadan_periods_seq ON ramadan_periods (seq);
