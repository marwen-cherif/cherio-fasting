# AGENTS.md

## ⚠️ Public repository

https://github.com/marwen-cherif/cherio-fasting is **public**: everything committed (code, history, issues, PRs) is visible to anyone, and stays in git history even after deletion.

- Never commit secrets: API keys, tokens, passwords, private keys, service-account files, `.env` files, database URLs with credentials.
- Secrets go in `.env.local` (or another git-ignored file) and are read from environment variables. Commit only a `.env.example` with placeholder values.
- Before adding a new kind of config or credential file, add it to `.gitignore` first.
- Before every commit, check `git status` and the staged diff for secrets or personal data.
- Never put secrets or personal data in issues, PR bodies or commit messages either.
- If a secret is committed by mistake: revoke/rotate it immediately (rewriting history is not enough, it has already leaked), then remove it.
- GitHub account for this repo: `marwen-cherif`.

## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Working order

Pick the next issue with this in mind:

- **Ramadan is a chain.** #10 (prayer times from the position) comes first: #11 (Ramadan period), #12 (Ramadan Fasts), then #13 (Reminders during Ramadan) depend on it, in that order. #12 is where the `ramadan` colour token is first shown.
- **#17 (statistics)** does not depend on Ramadan and can go in parallel.
- **The server** (#14 skeleton, then #15 sync) is independent of the app. #16 (VPS deployment) is `ready-for-human`: an agent does not do it.
- **A feature with UI** starts with a prototype (`mattpocock-skills:prototype` skill), then is built with the design system: tokens and components from `app/src/ui/`, no hard-coded colour or font size (`docs/adr/0003-design-system-maison.md`).
- **After a merge with native changes** (a new native dependency or an `app.json` change), the EAS Workflow builds a new APK instead of an OTA update: say so in the PR, and list what must be checked on the phone.
