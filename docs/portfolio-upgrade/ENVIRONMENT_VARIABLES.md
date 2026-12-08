# Environment variables

`.env.example` contains names and placeholders only. `.env*` is ignored except `.env.example`. Never commit connection strings, passwords, API keys, or user data.

| Variable | Scope | Purpose |
|---|---|---|
| `DATABASE_URL` | Server only | Neon pooled PostgreSQL URL for runtime queries; its hostname contains `-pooler`. |
| `DATABASE_URL_UNPOOLED` | Local Prisma CLI | Neon-provided direct/unpooled database URL. |
| `DIRECT_URL` | Prisma CLI | Local alias for `DATABASE_URL_UNPOOLED`, selected first by `prisma7.config.ts`. |
| `NEON_BRANCH`, `NEON_BRANCH_ID` | Server/local tooling | Identifies the active Neon branch. |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | Server only | Managed Auth endpoint and signing-key endpoint for the active branch. |
| `NEON_AUTH_COOKIE_SECRET` | Server only | Local app cookie-signing secret. Use a separate value for development and production. |
| `NEON_ADMIN_EMAILS` | Server only | Comma-separated exact email allowlist for verified admin accounts. Empty/missing means no admin access. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Server only | Neon Object Storage branch-lineage credential. |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION` | Server only | Branch-specific Neon S3 endpoint and region. |
| `NEXT_PUBLIC_SITE_URL` | Public | Optional public origin; contains no secret. |

Neither database URL may use a `NEXT_PUBLIC_` prefix. `src/lib/env.ts` lazily validates database variables. Static public pages can render without a database connection.

## Current local configuration

Active `.env` points to Neon `development` (`br-little-darkness-bix06uco`): pooled `DATABASE_URL`, direct `DIRECT_URL`, development Auth URLs, a development-only cookie secret, and a development Object Storage endpoint. Neon `env pull` updated the Neon service variables while preserving unrelated lines. The unused `NEON_FUNCTION_HOST_SUFFIX` value was removed from active development config because this app does not use Neon Functions.

Before switching active config, the previous production `.env` was copied and byte-verified as ignored `.env.production.local`. Keep this separate file out of Git. `.env.production.local` is loaded only for production-mode Next processes; use it intentionally. Do not overwrite it during a development env pull.

Neon Object Storage credentials can be inherited through a parent branch and are valid for that branch and descendants; the endpoint is branch-specific. The development endpoint and credential were verified together by the storage health check. Do not copy values manually or use a production endpoint in local development.

No real values are included in this document. See [development branch setup](DEVELOPMENT_BRANCH_SETUP.md) for the verified variable roles and [Prisma configuration](PRISMA_CONFIGURATION.md) for how the CLI selects `DIRECT_URL`.

Phase 5 does not require `ADMIN_BOOTSTRAP_ENABLED` or `ADMIN_BOOTSTRAP_SECRET`: the Neon CLI supports direct, branch-scoped Auth user creation. Configure the actual owner email in local `NEON_ADMIN_EMAILS` only after choosing it; never commit it as an example value. See [the Auth bootstrap guide](AUTH_BOOTSTRAP_GUIDE.md).
