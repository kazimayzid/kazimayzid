# Database migration guide

## Current state

The existing initial migration, `prisma/migrations/20261208000000_init_portfolio_database/migration.sql`, is applied to Neon `development` (`br-little-darkness-bix06uco`) only. Prisma reports the schema is up to date. The nine application tables are empty. Production (`br-young-mode-bioys8ow`) remains unmigrated and unchanged. See [the provisioning report](DATABASE_PROVISIONING_REPORT.md) and [migration verification](INITIAL_MIGRATION_VERIFICATION.md).

## Local development environment

The ignored `.env` is configured for `development`. `DATABASE_URL` is pooled for application runtime; `DIRECT_URL` aliases `DATABASE_URL_UNPOOLED` and is used by Prisma CLI migrations. The prior production env is preserved separately in ignored `.env.production.local`. Do not display, commit, or copy connection values to documentation.

Before running a migration, verify `neon status`, `neon status --branch development`, the active branch id, and `npx prisma migrate status`. Use only a verified development branch. If a command shows production, stop and correct the target before continuing. Never approve a reset prompt.

## Existing migration workflow

For the already reviewed migration:

```sh
npm run db:validate
npm run db:generate
npx prisma migrate status
npm run db:migrate:deploy
npx prisma migrate status
npm run db:health
```

`migrate deploy` applies committed migrations and does not create a new migration. Prisma 7 CLI configuration reads `DIRECT_URL` first, so migration commands use the direct/unpooled development connection. The current migration has already been applied to development; do not reapply or create a duplicate.

For a future schema change, first edit `prisma/schema.prisma`, validate and generate, then use `npm run db:migrate:dev -- --name descriptive_change` on development to create a reviewed migration. Commit the migration and deploy it with `npm run db:migrate:deploy` only to its approved target. Never use `db push` as a migration substitute or `migrate reset` on a shared database.

## Production procedure (future)

- Verify the project and production branch identity independently and confirm the approved release/backup plan.
- Review the exact migration SQL and all custom constraints/indexes.
- Apply committed migrations in a controlled release with the production direct URL only after explicit release authorization.
- Do not use development commands or development env values for production.
- Keep the account on Free. If limits are reached or a command requires a paid plan, stop without enabling billing, an upgrade, or a payment method.

No production migration has been applied in this phase.
