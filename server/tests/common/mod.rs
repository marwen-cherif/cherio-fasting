//! Shared by the HTTP tests: the real router, a real PostgreSQL (`DATABASE_URL`), and JWTs signed
//! by a test key that a local server publishes as JWKS, like Zitadel's `/oauth/v2/keys`.
#![allow(dead_code)] // Each test file uses a part of it.

use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::{Json, Router, routing::get};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use cherio_server::{Config, app};
use jsonwebtoken::{Algorithm, EncodingKey, Header, encode};
use rsa::pkcs1::EncodeRsaPrivateKey;
use rsa::traits::PublicKeyParts;
use rsa::{Generate, PrivateKey};
use serde_json::{Value, json};
use sqlx::PgPool;

pub const KID: &str = "test-key";
pub const AUDIENCE: &str = "test-project";
pub const ME: &str = "me-sub";

pub struct TestKey {
    encoding: EncodingKey,
    jwk: Value,
}

pub fn test_key() -> &'static TestKey {
    static KEY: OnceLock<TestKey> = OnceLock::new();
    KEY.get_or_init(new_key)
}

/// A second key published nowhere, under the same `kid`: its signatures must not verify.
pub fn other_key() -> &'static TestKey {
    static KEY: OnceLock<TestKey> = OnceLock::new();
    KEY.get_or_init(new_key)
}

pub fn new_key() -> TestKey {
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
pub async fn setup(pool: PgPool) -> (Router, String) {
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

pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

pub fn sign(key: &TestKey, claims: Value) -> String {
    let mut header = Header::new(Algorithm::RS256);
    header.kid = Some(KID.into());
    encode(&header, &claims, &key.encoding).unwrap()
}

pub fn claims(issuer: &str, sub: &str, exp: u64) -> Value {
    json!({ "iss": issuer, "sub": sub, "aud": [AUDIENCE, "app-client-id"], "exp": exp, "iat": now() })
}
