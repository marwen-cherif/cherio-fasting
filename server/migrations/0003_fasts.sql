-- The manual fast (app/src/storage/db.ts): start and stop by hand, `end_at` null while in progress.
CREATE TABLE fasts (
    id TEXT PRIMARY KEY,
    start_at BIGINT NOT NULL,
    end_at BIGINT,
    updated_at BIGINT NOT NULL,
    deleted BIGINT NOT NULL,
    seq BIGINT NOT NULL
);

CREATE INDEX fasts_seq ON fasts (seq);
