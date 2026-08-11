# Twenty CRM — member resource

Self-hosted [Twenty](https://github.com/twentyhq/twenty) (open-source CRM) offered to members from **Account → Quick access → Server CRM**, so server owners can manage their server, team, staff, suppliers, and projects; Enterprise members can run their build project in it.

## Licensing (verified)

- Core: **AGPL-3.0** — free to self-host and offer to users over the network. We run it **unmodified** (no AGPL source obligations beyond what Twenty already publishes) and we do **not** copy its code into this repository (different stack: NestJS + Postgres vs Next + MariaDB, and AGPL must not mix into our proprietary app).
- Files marked `@license Enterprise` inside Twenty are commercial: do not enable Enterprise Edition features without a Twenty subscription.

## Deploy (VPS)

1. DNS: point `crm.fivemcoach.com` (or chosen subdomain) at the VPS.
2. ```bash
   cd deploy/twenty
   cp .env.example .env        # set SERVER_URL, APP_SECRET (openssl rand -base64 32), PG_DATABASE_PASSWORD
   docker compose up -d
   ```
3. Reverse proxy (nginx/caddy) `SERVER_URL` → `127.0.0.1:3000` with websockets enabled.
4. Open `SERVER_URL`, create the admin workspace, then create member workspaces or enable invite links.
5. App wiring: set `NEXT_PUBLIC_TWENTY_URL=https://crm.fivemcoach.com` in the app `.env` (and Vercel/VPS env) and redeploy — the "Server CRM" card appears on the Account page automatically.

## Smoke test (counts as "it works")

- `curl -f https://crm.fivemcoach.com/healthz` returns 200.
- Sign up, create a workspace, add one Company ("My RP Server") and one Task; both persist after `docker compose restart`.
- The Account page card opens it in a new tab.

## How members use it (suggested workspace template)

- **Companies** = their server / suppliers (host, script sellers).
- **People** = staff, devs, moderators, creators.
- **Opportunities** = monetization deals, partnerships, creator collabs.
- **Tasks/Notes** = build roadmap items, launch checklist.
- Enterprise members: one workspace per build project; our team joins as members so dev-hour work is visible in one place.

## Ops

- Backups: volume `db-data` (Postgres) — add to the VPS backup cron (`docker exec twenty-db-1 pg_dump -U postgres default | gzip > ...`).
- Updates: `docker compose pull && docker compose up -d`.
- Resource budget: ~1 vCPU / 2 GB RAM idle baseline; keep on the same VPS only if it has headroom.

