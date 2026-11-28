use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::extract::{FromRequestParts, State};
use axum::http::{StatusCode, header::AUTHORIZATION, request::Parts};
use axum::{
    Json, Router,
    routing::{get, post},
};
use jsonwebtoken::jwk::JwkSet;
use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode, decode_header};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use tokio::sync::Mutex;

mod sync;
pub use sync::columns as sync_columns;

pub struct Config {
    /// Zitadel instance URL, e.g. `https://my-instance.zitadel.cloud`. Must equal the token's `iss`.
    pub issuer: String,
    /// Zitadel project ID: Zitadel puts it in the `aud` of the project's access tokens.
    pub audience: String,
    /// The only user allowed in: the app is personal.
    pub allowed_sub: String,
}

/// Applies the migrations, then builds the router.
pub async fn app(config: Config, db: PgPool) -> Result<Router, sqlx::migrate::MigrateError> {
    sqlx::migrate!().run(&db).await?;
    let jwks = Jwks {
        url: format!("{}/oauth/v2/keys", config.issuer.trim_end_matches('/')),
        http: reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .build()
            .expect("HTTP client"),
        cache: Mutex::new(JwksCache {
            keys: JwkSet { keys: vec![] },
            fetched_at: None,
        }),
    };
    let state = AppState {
        config: Arc::new(config),
        db,
        jwks: Arc::new(jwks),
    };
    Ok(Router::new()
        .route("/health", get(health))
        .route("/me", get(me))
        .route("/sync/push", post(sync::push))
        .route("/sync/pull", get(sync::pull))
        .with_state(state))
}

#[derive(Clone)]
struct AppState {
    config: Arc<Config>,
    db: PgPool,
    jwks: Arc<Jwks>,
}

async fn health(State(state): State<AppState>) -> StatusCode {
    match sqlx::query("SELECT 1").execute(&state.db).await {
        Ok(_) => StatusCode::OK,
        Err(_) => StatusCode::SERVICE_UNAVAILABLE,
    }
}

async fn me(user: User) -> Json<User> {
    Json(user)
}

/// The authenticated user. As an extractor: 401 without a valid Zitadel JWT, 403 for anyone but
/// the configured user.
#[derive(Serialize, Deserialize)]
pub struct User {
    pub sub: String,
}

impl FromRequestParts<AppState> for User {
    type Rejection = StatusCode;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, StatusCode> {
        let token = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .ok_or(StatusCode::UNAUTHORIZED)?;
        let kid = decode_header(token)
            .ok()
            .and_then(|h| h.kid)
            .ok_or(StatusCode::UNAUTHORIZED)?;
        let key = state.jwks.key(&kid).await.ok_or(StatusCode::UNAUTHORIZED)?;

        let mut validation = Validation::new(Algorithm::RS256);
        validation.set_issuer(&[&state.config.issuer]);
        validation.set_audience(&[&state.config.audience]);
        validation.set_required_spec_claims(&["exp", "iss", "aud", "sub"]);
        let user = decode::<User>(token, &key, &validation)
            .map_err(|_| StatusCode::UNAUTHORIZED)?
            .claims;

        if user.sub != state.config.allowed_sub {
            return Err(StatusCode::FORBIDDEN);
        }
        Ok(user)
    }
}

/// Zitadel's public keys, cached. Zitadel rotates them without notice, so an unknown `kid`
/// triggers a refetch, at most once per `REFRESH_EVERY` so bad tokens cannot flood Zitadel.
/// The lock is held during the fetch: concurrent requests wait for it instead of failing.
struct Jwks {
    url: String,
    http: reqwest::Client,
    cache: Mutex<JwksCache>,
}

struct JwksCache {
    keys: JwkSet,
    fetched_at: Option<Instant>,
}

const REFRESH_EVERY: Duration = Duration::from_secs(30);

impl Jwks {
    async fn key(&self, kid: &str) -> Option<DecodingKey> {
        let mut cache = self.cache.lock().await;
        if let Some(jwk) = cache.keys.find(kid) {
            return DecodingKey::from_jwk(jwk).ok();
        }
        if cache
            .fetched_at
            .is_some_and(|at| at.elapsed() < REFRESH_EVERY)
        {
            return None;
        }
        cache.fetched_at = Some(Instant::now());
        cache.keys = self.fetch().await?;
        cache
            .keys
            .find(kid)
            .and_then(|jwk| DecodingKey::from_jwk(jwk).ok())
    }

    async fn fetch(&self) -> Option<JwkSet> {
        let res = self.http.get(&self.url).send().await.ok()?;
        res.error_for_status().ok()?.json().await.ok()
    }
}
