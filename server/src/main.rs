use cherio_server::{Config, app};
use sqlx::PgPool;

fn env(name: &str) -> String {
    std::env::var(name).unwrap_or_else(|_| panic!("missing environment variable {name}"))
}

#[tokio::main]
async fn main() {
    let config = Config {
        issuer: env("ZITADEL_ISSUER"),
        audience: env("ZITADEL_AUDIENCE"),
        allowed_sub: env("ALLOWED_SUB"),
    };
    let db = PgPool::connect(&env("DATABASE_URL"))
        .await
        .expect("cannot connect to PostgreSQL");
    let router = app(config, db).await.expect("migrations failed");

    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}"))
        .await
        .expect("cannot bind");
    println!("listening on {}", listener.local_addr().unwrap());
    axum::serve(listener, router).await.unwrap();
}
