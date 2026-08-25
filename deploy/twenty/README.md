# Twenty CRM — member resource

Self-hosted [Twenty](https://github.com/twentyhq/twenty) (open-source CRM) offered to members from **Account → Quick access → Server CRM**, so server owners can manage their server, team, staff, suppliers, and projects.

## Licensing (verified)

- Core: **AGPL-3.0** — free to self-host and offer to users over the network. We run it **unmodified** (no AGPL source obligations beyond what Twenty already publishes) and we do **not** copy its code into this repository. Twenty (NestJS) and FiveMCoach (Next.js) are separate applications with independent PostgreSQL deployments, and AGPL code must not mix into our proprietary app.
- Files marked `@license Enterprise` inside Twenty are commercial: do not enable Enterprise Edition features without a Twenty subscription.

## Deploy (VPS)

1. DNS: point `crm.fivemcoach.com` (or chosen subdomain) at the VPS.
2. ```bash
   cd deploy/twenty
   cp .env.example .env
   docker compose up -d
   ```
   Before `docker compose up`, set `TWENTY_IMAGE_DIGEST` to the immutable
   `sha256:...` digest of the exact Twenty release that passed the staging checks
   below. Server and worker are both forced to use that digest. This repository
   has no recorded project-tested version, so it intentionally does not guess
   one or fall back to a mutable tag.
3. Set a strong `APP_SECRET`, a strong `PG_DATABASE_PASSWORD`, and the public
   HTTPS `SERVER_URL` in `.env`.
4. Reverse proxy `SERVER_URL` to `127.0.0.1:${SERVER_PORT:-3000}` with websockets enabled.
5. Open `SERVER_URL`, create the admin workspace, then create member workspaces or enable invite links.
6. App wiring: set `NEXT_PUBLIC_TWENTY_URL` in the FiveMCoach production env and redeploy. The "Server CRM" card appears on the Account page automatically.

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

## Release gate

Validate a candidate Twenty release and its `TWENTY_IMAGE_DIGEST` in staging
before production:

1. Read the upstream release notes and migration warnings for that exact tag.
2. Restore a recent production backup into staging.
3. Run `docker compose pull` and `docker compose up -d` with the candidate.
4. Wait until `docker compose ps` reports the server and database healthy.
5. Complete the smoke test above, restart the stack, and repeat it.
6. Record the tested release, `TWENTY_IMAGE_DIGEST` and backup identifier in the
   change record before production rollout.

The compose file cannot start without an explicit digest. Server and worker
always run the same exact image bytes.

## Backup and rollback

Before every image change, create a database backup and copy the local-storage
volume using the VPS backup system. A database-only backup is not sufficient for
locally stored attachments.

Database backup from `deploy/twenty`:

```bash
docker compose exec -T db pg_dump -U postgres -d default -Fc > twenty-before-upgrade.dump
test -s twenty-before-upgrade.dump
```

Test restore only in an isolated staging database:

```bash
docker compose exec -T db pg_restore -U postgres -d default --clean --if-exists < twenty-before-upgrade.dump
```

Rollback is not merely changing the image digest after a database migration. If
the upstream release changed the schema incompatibly, restore both the previous
database backup and local-storage snapshot, set the former exact
`TWENTY_IMAGE_DIGEST`, then recreate the stack. Never test a restore against the
only production copy.

## Ongoing operations

- Back up both named volumes: `db-data` and `server-local-data`.
- Updates: change `TWENTY_IMAGE_DIGEST` only after the release gate, then run
  `docker compose pull` and `docker compose up -d`.
- After update: inspect `docker compose ps` and `docker compose logs --since 10m server worker`, then run the smoke test.
- Resource budget: ~1 vCPU / 2 GB RAM idle baseline; keep on the same VPS only if it has headroom.
