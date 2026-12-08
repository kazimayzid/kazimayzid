# Development branch setup

**Verified:** 2026-12-08

**Project:** `kazimayzid-portfolio` (`snowy-voice-15117741`)

**Plan:** Neon Free, $0/month

## Branch and usage

The project is in `aws-ap-southeast-1`. `production` (`br-young-mode-bioys8ow`) is the default branch. `development` (`br-little-darkness-bix06uco`) is a ready, persistent child of production. The project has 2 of its 10 Free-plan branches in use, leaving 8.

At verification, project usage since Dec 8 was 0.15 CU-hours, 32.47 MB database storage, 7.08 MB history, 434.67 kB network transfer, and 0 kB Object Storage. The Console listed 100 CU-hours/month, 1 GB storage, and 10 branches per project. This snapshot can lag by up to an hour.

## Production preflight

The development clone was created only after read-only checks found no application data to copy:

- Production `neondb` was PostgreSQL 18.7 and about 8.23 MB.
- Production `public` had no tables or Prisma migration history.
- The managed `neon_auth` schema had 9 tables but no users or sessions.
- The private `uploads` bucket had no objects.

The existing Auth provider configuration was retained by the clone. After development setup, production was rechecked and still had no public tables, migration history, or storage objects.

## Development environment

The local `.neon` link and active `.env` target `development`. The original ignored production `.env` was copied and verified byte-for-byte as `.env.production.local` before the active file changed. Both files are ignored by Git; do not copy their values into documentation or commit them.

- `DATABASE_URL`: pooled development connection for the Node runtime.
- `DATABASE_URL_UNPOOLED`: development direct connection from Neon.
- `DIRECT_URL`: local alias for `DATABASE_URL_UNPOOLED`, used by Prisma 7 CLI migrations.
- `NEON_BRANCH` / `NEON_BRANCH_ID`: development branch identity.
- `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL`: development Auth endpoints.
- `NEON_AUTH_COOKIE_SECRET`: newly generated development-only cookie secret.
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`: pulled for development. Neon returned the credential inherited through the parent branch lineage; the S3 endpoint is development-specific and the credential is valid for the branch and descendants. The existing storage health script verified this endpoint and credential together.

The unused `NEON_FUNCTION_HOST_SUFFIX` production value was removed from active development `.env` because this app has no Neon Functions service.

## Service checks

- The development branch has Neon Auth enabled and a private `uploads` bucket. `neon config plan --branch development` reports no differences from `neon.ts`.
- Neon Auth is enabled on development. Phase 5 enabled required email OTP verification and disabled email/password sign-up in the provider configuration; the app proxy also blocks signup paths. Localhost redirects remain allowed. No explicit trusted domains are configured. The development JWKS URL previously returned HTTP 200 and one public key.
- No user account was created. The supported CLI account creation command and required owner follow-up are documented in [AUTH_BOOTSTRAP_GUIDE.md](AUTH_BOOTSTRAP_GUIDE.md).
- `npm run storage:health` successfully uploaded, downloaded, and deleted its temporary test object on development. A subsequent object listing was empty.
- `npm run db:health` succeeded against development.

## Ongoing use

Use `npm run dev` with active `.env` for local development. Keep Prisma migrations on the linked development branch and use `DIRECT_URL`. Before any production release, review the committed migration, verify production identity and backup/recovery, then apply only through the controlled release process documented in [the migration guide](DATABASE_MIGRATION_GUIDE.md).
