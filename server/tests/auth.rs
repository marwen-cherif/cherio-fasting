//! HTTP tests of the authentication. Helpers in `common`.

mod common;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::*;
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

async fn get_me(app: Router, token: Option<&str>) -> (StatusCode, Value) {
    let mut req = Request::get("/me");
    if let Some(token) = token {
        req = req.header("authorization", format!("Bearer {token}"));
    }
    let res = app.oneshot(req.body(Body::empty()).unwrap()).await.unwrap();
    let status = res.status();
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

#[sqlx::test(migrations = false)]
async fn health_answers_once_migrations_ran(pool: PgPool) {
    let (app, _) = setup(pool).await;
    let res = app
        .oneshot(Request::get("/health").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
}

#[sqlx::test(migrations = false)]
async fn no_token_is_unauthorized(pool: PgPool) {
    let (app, _) = setup(pool).await;
    assert_eq!(get_me(app, None).await.0, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = false)]
async fn garbage_token_is_unauthorized(pool: PgPool) {
    let (app, _) = setup(pool).await;
    assert_eq!(
        get_me(app, Some("not-a-jwt")).await.0,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = false)]
async fn token_signed_by_another_key_is_unauthorized(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let token = sign(other_key(), claims(&issuer, ME, now() + 600));
    assert_eq!(get_me(app, Some(&token)).await.0, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = false)]
async fn expired_token_is_unauthorized(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let token = sign(test_key(), claims(&issuer, ME, now() - 3600));
    assert_eq!(get_me(app, Some(&token)).await.0, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = false)]
async fn token_for_another_audience_is_unauthorized(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let mut c = claims(&issuer, ME, now() + 600);
    c["aud"] = json!(["someone-else"]);
    assert_eq!(
        get_me(app, Some(&sign(test_key(), c))).await.0,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = false)]
async fn token_from_another_issuer_is_unauthorized(pool: PgPool) {
    let (app, _) = setup(pool).await;
    let token = sign(test_key(), claims("https://evil.example", ME, now() + 600));
    assert_eq!(get_me(app, Some(&token)).await.0, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = false)]
async fn valid_token_of_another_user_is_forbidden(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let token = sign(test_key(), claims(&issuer, "someone-else", now() + 600));
    assert_eq!(get_me(app, Some(&token)).await.0, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = false)]
async fn valid_token_of_the_configured_user_returns_their_identity(pool: PgPool) {
    let (app, issuer) = setup(pool).await;
    let token = sign(test_key(), claims(&issuer, ME, now() + 600));
    assert_eq!(
        get_me(app, Some(&token)).await,
        (StatusCode::OK, json!({ "sub": ME }))
    );
}
