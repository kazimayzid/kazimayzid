# Initial migration verification

**Verified:** 2026-12-08

**Migration:** `20261208000000_init_portfolio_database`

**Target:** Neon `development` (`br-little-darkness-bix06uco`)

## Preflight

Before migration, the development database was confirmed as `neondb` on PostgreSQL 18.7. Its `public` schema had 0 tables, no `_prisma_migrations` table, and no application rows. Neon Auth remained in its separate managed schema. Production was not the migration target.

`npm run db:validate` passed and `npm run db:generate` generated Prisma Client 7.10.1. Prisma's generated SQL from the current schema matched the migration's Prisma-managed SQL prefix. The existing SQL also retains the three intentional additions: singleton profile check, skill proficiency range check, and partial unique active-resume index.

`npx prisma migrate status` showed exactly one pending migration. `npm run db:migrate:deploy` applied that existing migration via `DIRECT_URL` and reported all migrations successfully applied. A post-migration status reports the database schema is up to date.

## Catalog results

Application tables (all empty):

- `profiles`
- `social_links`
- `projects`
- `services`
- `skills`
- `media`
- `resumes`
- `contact_messages`
- `site_settings`

Verified catalog details:

- Four enums: `media_provider`, `media_resource_type`, `publish_status`, `contact_message_status`.
- Nine application primary keys and five foreign keys.
- Eight model-level unique indexes, plus the custom partial unique index `resumes_one_active_idx` for rows where `isActive = true`.
- Check constraints `profiles_singleton_key_check` and `skills_proficiency_range_check`.
- Prisma migration history contains one finished row for `20261208000000_init_portfolio_database`.
- All nine application tables have 0 rows. Neon Auth still has 0 users and 0 sessions.
- The catalog has 29 indexes total, including Prisma's bookkeeping and primary-key indexes.

## Health and production isolation

- `npm run db:health` succeeded after migration. It executes only `SELECT 1` and redacts diagnostics.
- Production was rechecked through the preserved production environment: it still has 0 public tables and no Prisma migration table. The production `uploads` bucket remains empty.
- No `db push`, reset, new migration, invented content, or Auth account creation was performed.

See [the provisioning report](DATABASE_PROVISIONING_REPORT.md) for plan usage and [the branch setup report](DEVELOPMENT_BRANCH_SETUP.md) for environment and service details.
