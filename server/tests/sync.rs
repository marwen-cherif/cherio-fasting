//! HTTP tests of the sync contract (`openapi.yaml`): push, pull, last write wins, tombstones.

mod common;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::*;
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

async fn call(
    app: &Router,
    token: Option<&str>,
    method: &str,
    uri: &str,
    body: Option<Value>,
) -> (StatusCode, Value) {
    let mut req = Request::builder().method(method).uri(uri);
    if let Some(token) = token {
        req = req.header("authorization", format!("Bearer {token}"));
    }
    let req = match body {
        Some(b) => req
            .header("content-type", "application/json")
            .body(Body::from(b.to_string())),
        None => req.body(Body::empty()),
    };
    let res = app.clone().oneshot(req.unwrap()).await.unwrap();
    let status = res.status();
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

/// The app, and a token of the configured user.
async fn signed_in(pool: PgPool) -> (Router, String) {
    let (app, issuer) = setup(pool).await;
    (app, sign(test_key(), claims(&issuer, ME, now() + 600)))
}

async fn push(app: &Router, token: &str, changes: Value) -> (StatusCode, Value) {
    call(
        app,
        Some(token),
        "POST",
        "/sync/push",
        Some(json!({ "changes": changes })),
    )
    .await
}

async fn pull(app: &Router, token: &str, cursor: Option<i64>) -> Value {
    let uri = cursor.map_or("/sync/pull".to_string(), |c| {
        format!("/sync/pull?cursor={c}")
    });
    let (status, body) = call(app, Some(token), "GET", &uri, None).await;
    assert_eq!(status, StatusCode::OK);
    body
}

fn reminder(updated_at: i64, label: &str, deleted: i64) -> Value {
    json!({ "entity": "reminders", "row": {
        "id": "r1", "label": label, "period": "fast", "paused": 0,
        "every_minutes": 120, "times": null, "updated_at": updated_at, "deleted": deleted,
    }})
}

fn setting(updated_at: i64, value: &str) -> Value {
    json!({ "entity": "settings", "row": { "key": "notifications.fastEnd", "value": value, "updated_at": updated_at } })
}

#[sqlx::test(migrations = false)]
async fn push_then_pull_gives_the_rows_back_with_a_cursor(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    assert_eq!(
        push(
            &app,
            &token,
            json!([reminder(100, "Eau", 0), setting(50, "false")])
        )
        .await,
        (StatusCode::OK, json!({ "applied": 2 }))
    );

    let first = pull(&app, &token, Some(0)).await;
    assert_eq!(
        first["changes"],
        json!([reminder(100, "Eau", 0), setting(50, "false")])
    );
    let cursor = first["cursor"].as_i64().unwrap();
    let again = pull(&app, &token, Some(cursor)).await;
    assert_eq!(
        (&again["cursor"], &again["changes"]),
        (&json!(cursor), &json!([]))
    );

    push(&app, &token, json!([setting(60, "true")])).await;
    let next = pull(&app, &token, Some(cursor)).await;
    assert_eq!(next["changes"], json!([setting(60, "true")]));
}

fn fast(updated_at: i64, end_at: Option<i64>) -> Value {
    json!({ "entity": "fasts", "row": {
        "id": "f1", "start_at": 1_000, "end_at": end_at, "updated_at": updated_at, "deleted": 0,
    }})
}

#[sqlx::test(migrations = false)]
async fn a_fast_in_progress_syncs_then_its_stop_wins(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    push(&app, &token, json!([fast(100, None)])).await;
    assert_eq!(
        pull(&app, &token, None).await["changes"],
        json!([fast(100, None)])
    );

    push(&app, &token, json!([fast(200, Some(5_000))])).await;
    assert_eq!(
        push(&app, &token, json!([fast(150, None)])).await.1,
        json!({ "applied": 0 })
    );
    assert_eq!(
        pull(&app, &token, None).await["changes"],
        json!([fast(200, Some(5_000))])
    );
}

#[sqlx::test(migrations = false)]
async fn the_latest_updated_at_wins_whatever_the_order_of_arrival(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    push(&app, &token, json!([reminder(200, "Newer", 0)])).await;
    assert_eq!(
        push(&app, &token, json!([reminder(100, "Older", 0)]))
            .await
            .1,
        json!({ "applied": 0 })
    );
    assert_eq!(
        pull(&app, &token, None).await["changes"],
        json!([reminder(200, "Newer", 0)])
    );

    push(&app, &token, json!([reminder(300, "Newest", 0)])).await;
    assert_eq!(
        pull(&app, &token, None).await["changes"],
        json!([reminder(300, "Newest", 0)])
    );

    // A tie keeps the stored version, as the app does.
    assert_eq!(
        push(&app, &token, json!([reminder(300, "Tie", 0)])).await.1,
        json!({ "applied": 0 })
    );
}

#[sqlx::test(migrations = false)]
async fn a_deletion_propagates_and_an_older_version_does_not_bring_the_row_back(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    push(&app, &token, json!([reminder(100, "Eau", 0)])).await;
    let cursor = pull(&app, &token, None).await["cursor"].as_i64().unwrap();

    push(&app, &token, json!([reminder(200, "Eau", 1)])).await;
    assert_eq!(
        pull(&app, &token, Some(cursor)).await["changes"],
        json!([reminder(200, "Eau", 1)])
    );

    push(&app, &token, json!([reminder(150, "Eau", 0)])).await;
    assert_eq!(
        pull(&app, &token, None).await["changes"],
        json!([reminder(200, "Eau", 1)])
    );
}

#[sqlx::test(migrations = false)]
async fn a_pull_without_cursor_returns_everything_for_a_restore(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    let all = json!([
        { "entity": "plan_versions", "row": { "id": "p1", "protocol": "omad", "eating_window_start_minutes": 1140,
          "eating_window_minutes": 60, "days": "[1,2]", "effective_from": 10, "updated_at": 10, "deleted": 0 } },
        { "entity": "fast_statuses", "row": { "id": "s1", "fast_start": 20, "status": "broken", "broken_at": 25, "updated_at": 30, "deleted": 0 } },
        { "entity": "fast_overrides", "row": { "id": "o1", "planned_start": 20, "start_at": 21, "end_at": 40, "updated_at": 30, "deleted": 0 } },
        reminder(70, "Eau", 0),
        { "entity": "ramadan_periods", "row": { "id": "y1", "hijri_year": 1447, "start": "2026-02-18", "days": 30, "updated_at": 80, "deleted": 0 } },
        setting(90, "false"),
    ]);
    assert_eq!(
        push(&app, &token, all.clone()).await.1,
        json!({ "applied": 6 })
    );
    assert_eq!(pull(&app, &token, None).await["changes"], all);
}

#[sqlx::test(migrations = false)]
async fn another_user_and_no_token_are_refused(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let other = sign(test_key(), claims(&issuer, "someone-else", now() + 600));
    assert_eq!(
        push(&app, &other, json!([reminder(100, "Eau", 0)])).await.0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        call(&app, Some(&other), "GET", "/sync/pull", None).await.0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        call(&app, None, "GET", "/sync/pull", None).await.0,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = false)]
async fn a_change_that_does_not_fit_its_table_is_refused_and_nothing_is_written(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    let mut unknown_column = reminder(100, "Eau", 0);
    unknown_column["row"]["x); DROP TABLE reminders; --"] = json!(1);
    let mut wrong_type = reminder(100, "Eau", 0);
    wrong_type["row"]["paused"] = json!("no");
    let mut missing = reminder(100, "Eau", 0);
    missing["row"].as_object_mut().unwrap().remove("label");
    let unknown_entity = json!({ "entity": "users", "row": { "id": "u1", "updated_at": 1 } });

    for bad in [unknown_column, wrong_type, missing, unknown_entity] {
        assert_eq!(
            push(&app, &token, json!([setting(50, "false"), bad]))
                .await
                .0,
            StatusCode::BAD_REQUEST
        );
    }
    assert_eq!(pull(&app, &token, None).await["changes"], json!([]));
}

#[sqlx::test(migrations = false)]
async fn every_pull_names_the_server_so_a_reset_database_is_noticed(pool: PgPool) {
    let (app, token) = signed_in(pool).await;
    let first = pull(&app, &token, None).await["server"].clone();
    assert!(first.as_str().is_some_and(|s| !s.is_empty()));
    assert_eq!(pull(&app, &token, Some(5)).await["server"], first);
}

#[sqlx::test(migrations = false)]
async fn the_declared_columns_match_the_tables(pool: PgPool) {
    let (_app, _) = setup(pool.clone()).await;
    for (table, columns) in cherio_server::sync_columns() {
        let actual: Vec<(String,)> = sqlx::query_as(
            "SELECT column_name::text FROM information_schema.columns WHERE table_name = $1 AND column_name <> 'seq' ORDER BY ordinal_position",
        )
        .bind(table)
        .fetch_all(&pool)
        .await
        .unwrap();
        let actual: Vec<String> = actual.into_iter().map(|(c,)| c).collect();
        assert_eq!(actual, columns, "columns of {table}");
    }
}
