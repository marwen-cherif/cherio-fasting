# Serveur Cherio Fasting

API Rust (axum, sqlx, PostgreSQL). Elle sert seulement à sauvegarder et synchroniser : le téléphone reste la source de vérité (voir `docs/adr/0001-phone-is-source-of-truth.md`).

## Lancer en local

```sh
cp .env.example .env   # puis remplir .env (git-ignoré)
docker compose up --build
curl localhost:8080/health
```

Les migrations (`migrations/`) s'appliquent au démarrage.

## Tests

Les tests d'intégration ont besoin d'un PostgreSQL ; chaque test y crée sa propre base.

```sh
docker run -d --name cherio-test-pg -e POSTGRES_PASSWORD=test -p 55432:5432 postgres:17-alpine
DATABASE_URL=postgres://postgres:test@localhost:55432/postgres cargo test
```

## Endpoints

- `GET /health` : 200 si la base répond.
- `GET /me` : l'identité (`{"sub": …}`) du porteur d'un JWT Zitadel valide. 401 sans token valide, 403 pour tout autre utilisateur que `ALLOWED_SUB`.
- `POST /sync/push` : les changements du téléphone (`{"changes": [{"entity", "row"}]}`, 500 au plus). Pour chaque enregistrement, le `updated_at` le plus récent gagne, une égalité garde la version stockée, et une suppression (`deleted: 1`) est une version comme une autre. Tout ou rien : un changement qui ne colle pas au schéma de sa table donne 400 et rien n'est écrit.
- `GET /sync/pull?cursor=N` : les changements écrits après le curseur, dans l'ordre d'écriture, et le nouveau curseur. Sans curseur, tout (restauration d'un nouveau téléphone).

Le contrat complet est dans [`openapi.yaml`](openapi.yaml). Une table PostgreSQL par entité (`migrations/0002_sync.sql`), avec les mêmes clés et colonnes que l'app (`app/src/storage/db.ts`), plus une colonne `seq` qui ordonne les écritures. Ajouter une entité : la table dans une migration, et sa déclaration dans `ENTITIES` (`src/sync.rs`).

## Zitadel

Dans le projet Zitadel, une application de type « Native » :

- PKCE, redirect URI `cheriofasting://auth` ;
- type de token d'accès **JWT** (l'API valide les tokens localement avec `ZITADEL_ISSUER/oauth/v2/keys`) ;
- refresh token activé (l'app demande le scope `offline_access`).

`ZITADEL_AUDIENCE` est l'ID du projet, `ALLOWED_SUB` ton ID d'utilisateur.

## Image

La CI (`.github/workflows/server.yml`) lance les tests puis, sur `main`, pousse `ghcr.io/marwen-cherif/cherio-fasting-server`. Le paquet GHCR doit rester privé.
