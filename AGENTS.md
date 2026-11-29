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

### Workflow

Features go through the `cherio-workflow` plugin: `/feature` (idea to pull request, on OpenSpec), `/briefing` (the owner's decision round), `/pilot`, `/auto-feature`, `/pr`. Project settings: `docs/agents/workflow.md`. Specs: `openspec/`.

### Issue tracker

Issues are tracked in this repo's GitHub Issues, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
