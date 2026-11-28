//! HTTP tests: the real router, a real PostgreSQL (`DATABASE_URL`), and JWTs signed by a
//! test key that a local server publishes as JWKS, like Zitadel's `/oauth/v2/keys`.

use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::{Json, Router, routing::get};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use cherio_server::{Config, app};
use http_body_util::BodyExt;
use jsonwebtoken::{Algorithm, EncodingKey, Header, encode};
use rsa::pkcs1::EncodeRsaPrivateKey;
use rsa::traits::PublicKeyParts;
use rsa::{Generate, PrivateKey};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

const KID: &str = "test-key";
const AUDIENCE: &str = "test-project";
const ME: &str = "me-sub";

struct TestKey {
    encoding: EncodingKey,
    jwk: Value,
}

fn test_key() -> &'static TestKey {
    static KEY: OnceLock<TestKey> = OnceLock::new();
    KEY.get_or_init(new_key)
}

/// A second key published nowhere, under the same `kid`: its signatures must not verify.
fn other_key() -> &'static TestKey {
    static KEY: OnceLock<TestKey> = OnceLock::new();
    KEY.get_or_init(new_key)
}

fn new_key() -> TestKey {
    let key = PrivateKey::generate();
    TestKey {
        encoding: EncodingKey::from_rsa_der(key.to_pkcs1_der().unwrap().as_bytes()),
        jwk: json!({
            "kty": "RSA", "use": "sig", "alg": "RS256", "kid": KID,
            "n": URL_SAFE_NO_PAD.encode(key.n_bytes()),
            "e": URL_SAFE_NO_PAD.encode(key.e_bytes()),
        }),
    }
}

/// Starts a fake issuer serving the test key as JWKS, and builds the app against it.
async fn setup(pool: PgPool) -> (Router, String) {
    let jwks = json!({ "keys": [test_key().jwk] });
    let issuer_app = Router::new().route("/oauth/v2/keys", get(move || async move { Json(jwks) }));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let issuer = format!("http://{}", listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(listener, issuer_app).await.unwrap() });

    let config = Config {
        issuer: issuer.clone(),
        audience: AUDIENCE.into(),
        allowed_sub: ME.into(),
    };
    (app(config, pool).await.unwrap(), issuer)
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

fn sign(key: &TestKey, claims: Value) -> String {
    let mut header = Header::new(Algorithm::RS256);
    header.kid = Some(KID.into());
    encode(&header, &claims, &key.encoding).unwrap()
}

fn claims(issuer: &str, sub: &str, exp: u64) -> Value {
    json!({ "iss": issuer, "sub": sub, "aud": [AUDIENCE, "app-client-id"], "exp": exp, "iat": now() })
}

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
