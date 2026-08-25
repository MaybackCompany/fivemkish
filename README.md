# FiveM Kish

FiveM Kish is the public source repository for the FiveMCoach web application: marketing pages, authentication, classroom content, memberships, services, billing integrations, and administrative tools.

The application uses Next.js, React, TypeScript, Prisma, PostgreSQL, Tailwind CSS, and `next-intl`.

## Requirements

- Node.js 20.9 or newer
- pnpm 10.33.2
- PostgreSQL for database-backed features

## Local setup

1. Install dependencies:

   ```bash
   pnpm install --frozen-lockfile
   ```

2. Copy the safe example configuration and replace the placeholders:

   ```bash
   cp .env.production.example .env
   ```

3. Generate the Prisma client:

   ```bash
   pnpm exec prisma generate
   ```

4. Start the development server:

   ```bash
   pnpm dev
   ```

The site is available at `http://localhost:3000` by default. Optional integrations remain dormant when their documented environment variables are absent.

## Validation

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Production operations

The canonical self-hosted release contract is documented in
[`docs/adr/0001-build-swap-deploy.md`](docs/adr/0001-build-swap-deploy.md).
Production releases use PM2, rotated Next.js build directories, an ignored
runtime pointer, database-backed health verification, and automatic rollback.
`Caddyfile` is an optional alternative edge configuration and is not part of
the default Cloudflare tunnel path.

## Repository hygiene

This repository intentionally contains no production environment files, database exports, customer uploads, payment records, build output, private operational reports, or historical Git data from the original private repository.

Use fictional data in fixtures and examples. Never commit credentials, customer identifiers, private classroom attachments, or generated deployment artifacts.

## Security

Please follow [SECURITY.md](SECURITY.md) and do not report vulnerabilities containing sensitive details in a public issue.

## License

The source is publicly visible but is not open-source licensed. See [LICENSE](LICENSE).
