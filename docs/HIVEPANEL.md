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
| **Env file (server)** | `/var/lib/taal/qa.env` |
| **Mail** | Mailpit on `mailpit:1025` (UI: https://mailpit.qa.thomasg.be) — replace with real SMTP when ready |

Stack: **Payload 3.94** + **Postgres**.

## Redeploy

From the repo root:

```bash
./scripts/deploy-qa.sh
```

Or push to `main` / `dev` (GitHub Actions SSH-deploys via `scripts/hive-roll.sh`). Requires repo secret `QA_SSH_KEY`.

## Required labels

| Label | Value |
|-------|-------|
| `hive.hostnames` | `buurtaal.thomasg.be` + public NL/DE hosts (comma-separated) |
| `caddy` | same hosts (newline-separated) |
| `caddy.reverse_proxy` | `{{upstreams}}` |

## Mongo → Postgres import (completed)

Collections keep Mongo ObjectId strings as text primary keys (`src/collections/textId.ts`). Re-import notes and one-off commands live in git history / `scripts/migrate-mongo-to-postgres.mjs` if ever needed again.
