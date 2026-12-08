# Production on Hivepanel (`buurtaal.thomasg.be`)

onderwijsmateriaal-buurtaal runs on **qa.thomasg.be** (Docker Swarm + Hivepanel + Caddy). Not CapRover.

| | |
|---|---|
| **Panel** | https://qa.thomasg.be |
| **Primary URL** | https://buurtaal.thomasg.be |
| **Public URLs** | https://onderwijsmateriaal-buurtaal.nl · https://unterrichtsmaterial-nachbarsprache.de |
| **SSH** | `root@qa.thomasg.be` (`157.90.232.249`) |
| **App service** | `taal` |
| **Database** | `taal-postgres` (`thgh/postgres:18-alpine`, volume `taal-pg` → `/var/lib/postgresql`) |
| **Uploads volume** | `taal-uploads` → `/app/uploads` |
| **Env file (server)** | `/var/lib/taal/qa.env` (must include `HOSTNAME=0.0.0.0` — Next binds to `HOSTNAME`) |
| **Mail** | Mailpit on `mailpit:1025` (UI: https://mailpit.qa.thomasg.be) — replace with real SMTP when ready |

Stack: **Payload 3.94** + **Postgres**.

## Redeploy

**Preferred:** push to `main` (or `dev`). GitHub Actions SSH-deploys via `scripts/hive-roll.sh`. Requires repo secret `QA_SSH_KEY`.

Manual fallback from the repo root: `./scripts/deploy-qa.sh`

## Required labels

| Label | Value |
|-------|-------|
| `hive.hostnames` | `buurtaal.thomasg.be` + public NL/DE hosts (comma-separated) |
| `caddy` | same hosts (newline-separated) |
| `caddy.reverse_proxy` | `{{upstreams}}` |

## Schema migrations

Production uses Payload **`prodMigrations`** (run on container boot). Migration files live in `src/migrations/` and are exported from `src/migrations/index.ts`.

Workflow:

1. Locally: develop with Drizzle push (`PAYLOAD_DATABASE_PUSH=true` or default local push).
2. When ready: `pnpm payload migrate:create <name>`, review SQL, commit.
3. Deploy: the Swarm service applies pending migrations before Payload finishes init.

Do not mix push and migrations on the same database. The initial `20261208_105500_baseline` migration is a no-op checkpoint for the schema that already existed after the Mongo → Postgres import.

## Mongo → Postgres import (completed)

Collections keep Mongo ObjectId strings as text primary keys (`src/collections/textId.ts`). Re-import notes and one-off commands live in git history / `scripts/migrate-mongo-to-postgres.mjs` if ever needed again.
