//! Sync endpoints (`openapi.yaml`). The phone sends rows of its SQLite tables as they are; for each
//! record the latest `updated_at` wins, a tie keeps the stored row, and a deletion is a version too.

use axum::Json;
use axum::extract::{Query, State};
use axum::http::StatusCode;
use serde::Deserialize;
use serde_json::{Map, Value, json};

use crate::{AppState, User};

#[derive(Clone, Copy)]
enum Kind {
    Text,
    Int,
}

struct Column {
    name: &'static str,
    kind: Kind,
    nullable: bool,
}

const fn text(name: &'static str) -> Column {
    Column {
        name,
        kind: Kind::Text,
        nullable: false,
    }
}
const fn int(name: &'static str) -> Column {
    Column {
        name,
        kind: Kind::Int,
        nullable: false,
    }
}
const fn nullable(c: Column) -> Column {
    Column {
        nullable: true,
        ..c
    }
}

struct Entity {
    table: &'static str,
    key: &'static str,
    columns: &'static [Column],
}

/// Every synced entity, as in the app (app/src/storage/db.ts) and migrations/0002_sync.sql. Table and
/// column names are only ever taken from here, never from a request.
const ENTITIES: &[Entity] = &[
    Entity {
        table: "plan_versions",
        key: "id",
        columns: &[
            text("id"),
            text("protocol"),
            int("eating_window_start_minutes"),
            int("eating_window_minutes"),
            text("days"),
            int("effective_from"),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "fast_statuses",
        key: "id",
        columns: &[
            text("id"),
            int("fast_start"),
            text("status"),
            nullable(int("broken_at")),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "fast_overrides",
        key: "id",
        columns: &[
            text("id"),
            int("planned_start"),
            int("start_at"),
            int("end_at"),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "reminders",
        key: "id",
        columns: &[
            text("id"),
            text("label"),
            text("period"),
            int("paused"),
            nullable(int("every_minutes")),
            nullable(text("times")),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "ramadan_periods",
        key: "id",
        columns: &[
            text("id"),
            int("hijri_year"),
            text("start"),
            int("days"),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "fasts",
        key: "id",
        columns: &[
            text("id"),
            int("start_at"),
            nullable(int("end_at")),
            int("updated_at"),
            int("deleted"),
        ],
    },
    Entity {
        table: "settings",
        key: "key",
        columns: &[text("key"), text("value"), int("updated_at")],
    },
];

/// The declared columns of each synced table, for the test that checks them against the database.
pub fn columns() -> Vec<(&'static str, Vec<String>)> {
    ENTITIES
        .iter()
        .map(|e| {
            (
                e.table,
                e.columns.iter().map(|c| c.name.to_string()).collect(),
            )
        })
        .collect()
}

/// As in openapi.yaml: the app sends its changes in batches of at most this many.
const MAX_CHANGES: usize = 500;

#[derive(Deserialize)]
pub struct Change {
    entity: String,
    row: Map<String, Value>,
}

#[derive(Deserialize)]
pub struct PushBody {
    changes: Vec<Change>,
}

/// The entity of a change whose row has exactly the columns of its table, with the right types.
fn checked(change: &Change) -> Option<&'static Entity> {
    let entity = ENTITIES.iter().find(|e| e.table == change.entity)?;
    let known = change
        .row
        .keys()
        .all(|k| entity.columns.iter().any(|c| c.name == k));
    let fits = entity.columns.iter().all(|c| match change.row.get(c.name) {
        Some(Value::Null) => c.nullable,
        Some(v) => match c.kind {
            Kind::Text => v.is_string(),
            Kind::Int => v.is_i64(),
        },
        None => false,
    });
    (known && fits).then_some(entity)
}

pub async fn push(
    _user: User,
    State(state): State<AppState>,
    Json(body): Json<PushBody>,
) -> Result<Json<Value>, StatusCode> {
    if body.changes.len() > MAX_CHANGES {
        return Err(StatusCode::BAD_REQUEST);
    }
    // All or nothing: every change is checked before anything is written.
    let entities = body
        .changes
        .iter()
        .map(checked)
        .collect::<Option<Vec<_>>>()
        .ok_or(StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(internal)?;
    let mut applied = 0;
    for (change, entity) in body.changes.iter().zip(entities) {
        let names: Vec<&str> = entity.columns.iter().map(|c| c.name).collect();
        let placeholders: Vec<String> = (1..=names.len()).map(|i| format!("${i}")).collect();
        let updates: Vec<String> = names
            .iter()
            .map(|n| format!("{n} = EXCLUDED.{n}"))
            .collect();
        let sql = format!(
            "INSERT INTO {t} ({cols}, seq) VALUES ({ph}, nextval('sync_seq')) \
             ON CONFLICT ({key}) DO UPDATE SET {updates}, seq = EXCLUDED.seq \
             WHERE {t}.updated_at < EXCLUDED.updated_at",
            t = entity.table,
            cols = names.join(", "),
            ph = placeholders.join(", "),
            key = entity.key,
            updates = updates.join(", "),
        );
        let mut query = // Only names from ENTITIES are interpolated; every value is bound.
        sqlx::query(sqlx::AssertSqlSafe(sql));
        for c in entity.columns {
            let value = &change.row[c.name];
            query = match c.kind {
                Kind::Int => query.bind(value.as_i64()),
                Kind::Text => query.bind(value.as_str().map(str::to_owned)),
            };
        }
        applied += query
            .execute(&mut *tx)
            .await
            .map_err(internal)?
            .rows_affected();
    }
    tx.commit().await.map_err(internal)?;
    Ok(Json(json!({ "applied": applied })))
}

#[derive(Deserialize)]
pub struct PullQuery {
    cursor: Option<i64>,
}

/// shortcut: two pushes committing out of `seq` order could hide a row from a pull made between them;
/// fine for one user on one phone at a time, revisit with several devices syncing at once.
pub async fn pull(
    _user: User,
    State(state): State<AppState>,
    Query(query): Query<PullQuery>,
) -> Result<Json<Value>, StatusCode> {
    let since = query.cursor.unwrap_or(0);
    let (server,): (String,) = sqlx::query_as("SELECT id FROM sync_server")
        .fetch_one(&state.db)
        .await
        .map_err(internal)?;
    let mut changes: Vec<(i64, Value)> = Vec::new();
    for entity in ENTITIES {
        let sql = format!(
            "SELECT seq, (to_jsonb(t) - 'seq')::text FROM {} t WHERE seq > $1",
            entity.table
        );
        let rows: Vec<(i64, String)> = sqlx::query_as(sqlx::AssertSqlSafe(sql))
            .bind(since)
            .fetch_all(&state.db)
            .await
            .map_err(internal)?;
        for (seq, row) in rows {
            let row: Value = serde_json::from_str(&row).map_err(internal)?;
            changes.push((seq, json!({ "entity": entity.table, "row": row })));
        }
    }
    changes.sort_by_key(|(seq, _)| *seq);
    let cursor = changes.last().map_or(since, |(seq, _)| *seq);
    Ok(Json(
        json!({ "server": server, "cursor": cursor, "changes": changes.into_iter().map(|(_, c)| c).collect::<Vec<_>>() }),
    ))
}

fn internal<E: std::fmt::Display>(e: E) -> StatusCode {
    eprintln!("sync error: {e}");
    StatusCode::INTERNAL_SERVER_ERROR
}
