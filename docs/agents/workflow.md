# Workflow

Project settings for the `cherio-workflow` plugin (`/feature`, `/auto-feature`, `/briefing`, `/pilot`, `/pr`, `/pr-auto-review`). The skills name these sections in « quotes ».

## Owner

Stamina. French with the owner, in reports, in OpenSpec artifacts and in PR bodies. Code, commits, PR titles and issue titles in English.

## Checks

Run the ones whose part the diff touches, from that folder. They are what CI runs.

- `app/`: `npm run typecheck`, then `npm test -- --ci`.
- `server/`: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings`, then `cargo test --locked` with `DATABASE_URL` pointing at a throwaway PostgreSQL (« Recette », Setup).

## Worktrees

- Root: `.claude/worktrees/<change-name>` in the main checkout, on `feat/<change-name>` or `fix/<change-name>` off `origin/main`.
- Bootstrap: `npm ci` in `app/`. `server/` needs none (cargo builds on first use).
- A worktree has no `server/.env`: never copy the main checkout's one; tests and the recette use a throwaway database.

## Review rules

The rules reviewer and the automatic PR review read:

- `AGENTS.md` (public repository: no secret, no personal data, anywhere);
- `app/AGENTS.md` (Expo rules);
- `GLOSSARY.md`: canonical names in the code, _Libellés_ on screen, nothing from _Avoid_;
- `docs/adr/`: a diff that contradicts an ADR is a finding.

Watch in particular: a UI string outside `app/src/i18n/`, a color or size written outside the tokens of `app/src/ui/`, time logic outside `app/src/engine/`, a server entity that drifts from `app/src/storage/db.ts`.

## Prototype

A change that adds or changes a screen gets a prototype before STOP 1. Design system: the one of the « Cherio Fasting » artifact; `docs/adr/0003-design-system-maison.md` describes it and `app/src/ui/` (tokens in `theme.ts`, components in `index.tsx`) is the reference when they disagree. Phone frame, light and dark, French labels from `GLOSSARY.md`.

## Recette

The stack below starts and stops without asking. Nothing here touches the VPS, the real database or the owner's account.

### Setup

- **Engine and storage rows** (plans, fasts, reminders, Ramadan, stats): played through `npm test` in `app/`, on the test the change adds at the agreed seam. Proof: the test name and its output.
- **Server rows**: a throwaway PostgreSQL on a free port, `docker run -d --name recette-<name>-pg -e POSTGRES_PASSWORD=recette -p <port>:5432 postgres:17-alpine`, then `DATABASE_URL=postgres://postgres:recette@localhost:<port>/postgres cargo test --locked` in `server/`. A row that needs the running API: `cargo run` with that `DATABASE_URL` and a free `PORT`, then `curl`. Proof: status and body excerpt. A row that needs a real Zitadel token is BLOCKED: never ask for one, never use the owner's.
- **Screen rows**: the app has no web build and no emulator on this machine. With a phone listed by `adb devices` that runs a development build: `npx expo start` in `app/`, play the row, proof with `adb exec-out screencap -p`. Without one: BLOCKED, reason « écran à jouer sur le téléphone », and the row goes to the owner at STOP 2.

### Teardown

- `docker rm -f recette-<name>-pg`; stop every `cargo run` and `expo start` you started.
- `git status` shows only the change's own files.

### Known traps

- Git Bash rewrites arguments that start with `/` (prefix the command with `MSYS_NO_PATHCONV=1`).
- Port 5432 and 8080 belong to the owner's local stack (`server/docker-compose.yml`): take other ports.

## Pilot

- One implementation at a time: a second `/feature` in apply would share the phone and the ports.
- Merging into `main` ships: the EAS workflow sends an OTA update or builds an APK, and the server image is pushed. A merge is a release.

## Protected

The pilot never merges alone, and `/auto-feature` escalates, a change that touches:

- `.github/`, `app/.eas/`, `app/eas.json`, `app/app.json`, `server/Dockerfile`, `server/docker-compose.yml`;
- `server/migrations/`;
- a dependency of `app/package.json` (a native module means a new APK, not an OTA update);
- sign-in, tokens or `ALLOWED_SUB` (app and server);
- the deployment to the VPS and its backups.

Never, for any agent: a secret or personal data in a commit, an issue, a PR or a review; a push to `main`; `--no-verify`; anything on the VPS or the production database.
