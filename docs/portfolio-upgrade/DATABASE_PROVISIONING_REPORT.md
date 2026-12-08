# Neon provisioning and migration report

**Verified:** 2026-12-08

**Status:** Development branch provisioned and initial migration verified; production remains unchanged.

**Plan:** Neon Free, $0/month. No billing, upgrade, or paid feature was enabled.

## Project and branch state

- Project: `kazimayzid-portfolio` (`snowy-voice-15117741`), region `aws-ap-southeast-1`.
- Production: `production` (`br-young-mode-bioys8ow`), default branch.
- Development: `development` (`br-little-darkness-bix06uco`), parented from production, ready, non-default, and without an expiration date.
- Branch allowance: 10 total. The project now has 2 branches, leaving 8 available.
- Console usage snapshot for this project since Dec 8, 2026: 0.15 CU-hours, 32.47 MB database storage, 7.08 MB history, 434.67 kB network transfer, and 0 kB Object Storage. Neon notes usage can be delayed by up to an hour.

The Console listed Free allowances of 100 CU-hours/project/month, 1 GB database storage/project, and 10 branches/project. The project usage was well below those limits at verification time. See the [Neon plan documentation](https://neon.com/docs/introduction/plans) for current published limits.

## Production safety preflight

Production was inspected read-only before branching and rechecked after the development migration:

- Database `neondb`, PostgreSQL 18.7, about 8.23 MB at preflight.
- `public` had no tables and no `_prisma_migrations` table.
- Neon Auth had 9 managed tables, 0 user rows, and 0 session rows; the existing provider configuration was retained by branch creation.
- Private `uploads` bucket existed and contained no objects.
- After development migration, production still had no public tables or Prisma migration history; its private bucket remained empty.

This made a production-parented development clone appropriate. No production migration, table change, data write, credential rotation, Auth change, or object write was performed.

## Development services and local environment

- The existing `neon.ts` policy dry-run reported no changes on development. Postgres, Neon Auth, and the private `uploads` bucket are available on the branch.
- `.env` now points to development. `DATABASE_URL` is pooled; `DIRECT_URL` aliases the development `DATABASE_URL_UNPOOLED` value for Prisma CLI work.
- Neon Auth base/JWKS URLs and Object Storage endpoint came from a development-scoped `neon env pull`. The S3 key pair is inherited through the production-to-development branch lineage; Neon documents these credentials as valid for the branch and its descendants. The distinct development endpoint was verified with the storage health check.
- A new development-only `NEON_AUTH_COOKIE_SECRET` was generated. The unused production Function suffix was removed from active development `.env`.
- The original production `.env` was preserved byte-for-byte as ignored `.env.production.local`. Neither file's values are in Git or this report.
- Neon Auth is enabled. Email/password is enabled with OTP verification method; no user or session was created. Localhost redirects are allowed; no other trusted domains are configured on the development branch.
- Development's private `uploads` bucket passed upload, download, and deletion checks. The temporary test object was removed; a subsequent list was empty.

## Database and migration result

- Development database identity: `neondb`, PostgreSQL 18.7, branch ID `br-little-darkness-bix06uco`.
- Before migration: 0 public tables, no Prisma migration history, and no application rows.
- Applied the existing `20261208000000_init_portfolio_database` migration using `npm run db:migrate:deploy`; Prisma used `DIRECT_URL`.
- After migration: the nine expected application tables exist; all nine contain 0 rows. The four enums, five foreign keys, eight model-level unique indexes, two custom check constraints, and partial unique active-resume index were verified. Prisma reports the database schema is up to date.
- `npm run db:health` succeeded using the pooled runtime URL.

See [development branch setup](DEVELOPMENT_BRANCH_SETUP.md) and [initial migration verification](INITIAL_MIGRATION_VERIFICATION.md) for detailed evidence.

## Local checks

Passed: `npm run db:validate`, `npm run db:generate`, `npm run db:migrate:deploy`, post-deploy `npx prisma migrate status`, `npm run db:health`, `npm run storage:health`, `npm run typecheck`, `npm run lint`, and `npm test` (7 passed, 0 failed). The Webpack production build passed. Its first sandboxed attempt could not capture the TypeScript CLI subprocess output; rerunning with the required local subprocess permission completed successfully.

The built app was started on loopback with the development `.env` preloaded. The homepage returned HTTP 200, `/api/health/database` returned HTTP 200 with `{ "status": "ok", "service": "postgres" }`, and `/api/auth/get-session` returned HTTP 200 without a session. The server was stopped after the checks. An existing development server detected on port 3000 was left untouched.

## Protection rules

Keep `.env` on development. `.env.production.local` preserves the previous production values for intentional production-mode use. Never run development migrations against production. Do not add CMS/CRUD features, create Auth accounts, or add user content in this phase. Keep the Neon project on Free and recheck usage before future provisioning.
