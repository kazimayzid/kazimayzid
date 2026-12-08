# Kazi Mayzid Portfolio

The portfolio uses Next.js App Router, React, TypeScript, and Tailwind CSS. The public portfolio remains static and does not require database credentials. Prisma 7 and Neon are connected for backend development on a separate Free-plan `development` branch; the initial migration is applied only there. The `production` branch remains unchanged and unmigrated.

## Local development

Requires Node.js 22.12 or newer for Prisma ORM 7.

```sh
npm install
npm run dev -- --webpack
```

## Quality and database commands

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run db:validate
npm run db:generate
npm run db:health
```

The database health check requires a real `DATABASE_URL` and performs only `SELECT 1`. Active local `.env` targets Neon `development`; the previous production environment is preserved in ignored `.env.production.local`. For setup and migration evidence, see [development branch setup](docs/portfolio-upgrade/DEVELOPMENT_BRANCH_SETUP.md), [initial migration verification](docs/portfolio-upgrade/INITIAL_MIGRATION_VERIFICATION.md), and [the database migration guide](docs/portfolio-upgrade/DATABASE_MIGRATION_GUIDE.md). Never point development migrations at production.

Admin routes use Neon Managed Auth and fail closed unless the verified account email is listed in server-only `NEON_ADMIN_EMAILS`. See the [authentication implementation](docs/portfolio-upgrade/AUTHENTICATION_IMPLEMENTATION.md), [admin authorization model](docs/portfolio-upgrade/ADMIN_AUTHORIZATION_MODEL.md), [owner account setup](docs/portfolio-upgrade/AUTH_BOOTSTRAP_GUIDE.md), and [security test report](docs/portfolio-upgrade/AUTH_SECURITY_TEST_REPORT.md). The owner account exists; password setup and email verification are pending, so live sign-in remains unverified.

## Project documentation

- [Portfolio upgrade overview](docs/portfolio-upgrade/README.md)
- [Frontend migration report](docs/portfolio-upgrade/FRONTEND_MIGRATION_COMPLETION.md)
- [Database implementation](docs/portfolio-upgrade/DATABASE_IMPLEMENTATION.md)
- [Prisma configuration](docs/portfolio-upgrade/PRISMA_CONFIGURATION.md)
- [Database relationships](docs/portfolio-upgrade/DATABASE_RELATIONSHIPS.md)
- [Database provisioning report](docs/portfolio-upgrade/DATABASE_PROVISIONING_REPORT.md)
- [Development branch setup](docs/portfolio-upgrade/DEVELOPMENT_BRANCH_SETUP.md)
- [Initial migration verification](docs/portfolio-upgrade/INITIAL_MIGRATION_VERIFICATION.md)
- [Environment variables](docs/portfolio-upgrade/ENVIRONMENT_VARIABLES.md)
- [Authentication implementation](docs/portfolio-upgrade/AUTHENTICATION_IMPLEMENTATION.md)
- [Admin authorization model](docs/portfolio-upgrade/ADMIN_AUTHORIZATION_MODEL.md)
- [Auth bootstrap guide](docs/portfolio-upgrade/AUTH_BOOTSTRAP_GUIDE.md)
- [Auth security test report](docs/portfolio-upgrade/AUTH_SECURITY_TEST_REPORT.md)
- [Dependency security review](docs/portfolio-upgrade/DEPENDENCY_SECURITY_REVIEW.md)

The existing Neon Auth service was verified for branch compatibility; no user account was created. The minimal admin landing page and private upload access are implemented; full CMS, contact submission, and media/resume management belong to later phases.
