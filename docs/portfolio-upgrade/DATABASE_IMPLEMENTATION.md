# Database implementation

**Status:** Phase 4B completed on Neon `development`; the existing initial migration is applied and verified there. Production remains unchanged. See [provisioning report](DATABASE_PROVISIONING_REPORT.md).  
**Runtime observed:** Next.js 16.5.1, Node.js 22.21.1, npm.  
**Database target:** Neon PostgreSQL Free, with Prisma ORM 7.10.1 and `@prisma/adapter-neon` 7.10.1. The Prisma CLI uses the patched same-major `effect@3.22.1` npm override documented in the [security review](DEPENDENCY_SECURITY_REVIEW.md).

## Architecture

- Prisma 7 uses the `prisma-client` generator with generated TypeScript in ignored `src/generated/prisma/`.
- `prisma7.config.ts` is the Prisma 7.10+ CLI configuration. CLI schema operations read `DIRECT_URL` first; runtime queries use `DATABASE_URL` through `PrismaNeon`.
- `src/server/db.ts` is marked `server-only`. Its lazy `getDb()` validates configuration only when used and caches the client for the current Node.js Next runtime; importing a public page does not require database variables.
- The Neon driver adapter uses the serverless driver path suitable for serverless and edge contexts. A Cloudflare deployment is still a separate compatibility gate: no Wrangler/OpenNext configuration or Worker runtime test was added. The Node singleton must not be assumed to define the correct Worker lifecycle.
- Zod validates the server and public environment variable groups lazily in `src/lib/env.ts`.
- `scripts/db-health-check.ts` performs a single `SELECT 1`, emits no connection details, and always disconnects.

## Initial model scope

Models are limited to current portfolio data and the requested CMS foundation: `Profile`, `SocialLink`, `Project`, `Service`, `Skill`, `Media`, `Resume`, `ContactMessage`, and `SiteSetting`. The schema does not add blog, category, experience, education, project gallery, auth, or user tables because no current public UI or approved feature requires them. Existing project technology labels are stored as a PostgreSQL `String[]`; no separate category/tag table is needed yet.

No personal profile content, skills, projects, CV, contact messages, or settings are seeded. No Cloudinary, contact, email, auth, or CRUD functionality is implemented.

## Migration status and safety

`prisma/migrations/20261208000000_init_portfolio_database/migration.sql` is generated from the schema and includes reviewed PostgreSQL check/partial-index SQL. It is applied only to the verified Neon `development` branch. The nine application tables are empty and Prisma reports no pending migrations. Production has no public tables or Prisma migration history. See [initial migration verification](INITIAL_MIGRATION_VERIFICATION.md).

Prisma Migrate is the intended schema history. `db push` is not the production migration strategy. Never run `migrate reset` against a shared or production database. Review the complete migration first; preserve the one-active-resume unique index and profile singleton check when editing it. Phase 4 is stopped before all DB-dependent checks until the owner configures both connection variables for a verified new development database.

## Free-tier policy

Neon Console confirmed Free at $0/month. At verification the project used 0.15 CU-hours, 32.47 MB database storage, 7.08 MB history, 434.67 kB network transfer, and 0 kB Object Storage; two of ten branches were in use. No paid service, billing setting, or upgrade was enabled. Recheck account usage before future provisioning. See [the Neon plan docs](https://neon.com/docs/introduction/plans).

See [configuration](PRISMA_CONFIGURATION.md), [migration guide](DATABASE_MIGRATION_GUIDE.md), [environment variables](ENVIRONMENT_VARIABLES.md), and [relationship diagram](DATABASE_RELATIONSHIPS.md).
