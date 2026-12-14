# Single-owner Neon Auth and first-account setup

This portfolio has one Admin identity: the verified email configured in `NEON_ADMIN_EMAILS`. It has no application-owned User or Admin table. Neon Managed Auth owns password credentials, verification state, and sessions. The application does not create an identity automatically.

## Account policy

- Set exactly one valid email address in `NEON_ADMIN_EMAILS` for each environment. The server rejects an empty, malformed, or multi-entry value.
- Admin access requires a valid unexpired Neon Auth session, a verified email, an unbanned user, and an exact normalized match to that one address.
- The Admin UI's same-origin Auth proxy only exposes email/password sign-in, session lookup, sign-out, and token-based password reset. Signup, social sign-in, email OTP sign-in, magic links, phone login, OAuth authorization, and all unlisted Auth proxy operations are rejected.
- This application proxy does not control direct requests to the Managed Auth branch URL. Disable signup on every Neon Auth branch, and remove/disable every configured provider or plugin that could create identities. The provider configuration is branch-specific.
- Never use a Prisma user table, password hash insert, Vercel build hook, public endpoint, or application startup to provision an identity.

## Development, Preview, and Production isolation

- **Local Development:** `.env` identifies the Development branch. The local initial setup route also requires the Development branch ID and an explicit `NEON_ADMIN_INITIAL_SETUP_ENABLED=true`.
- **Vercel Preview:** the initial setup route always rejects `VERCEL_ENV=preview`, even if someone copies the setup flag into Preview settings. Preview must use its own branch Auth URL, database URL, owner allowlist, and cookie secret. Do not copy Production credentials or setup privileges into Preview.
- **Vercel Production:** the initial setup route requires `VERCEL_ENV=production`, `NEON_BRANCH=production`, a nonempty `NEON_BRANCH_ID`, the Production owner allowlist, the canonical `NEXT_PUBLIC_SITE_URL`, and `NEON_ADMIN_INITIAL_SETUP_ENABLED=true`. The setup route sends only to the allowlisted address, only if that existing identity is present and not yet verified. Once verification completes, the setup email route refuses further setup requests. Ordinary password recovery is a separate owner-only route and does not depend on the setup flag.

The app cannot edit Vercel environment settings. After the owner completes password setup and email verification, remove `NEON_ADMIN_INITIAL_SETUP_ENABLED` or set it to `false` in Vercel Production and redeploy. Leave it unset in Preview. The code defaults to disabled when the value is absent.

## Required environment variable names

Configure the following independently for each deployment environment; the values must belong to that environment's Neon branch and Vercel origin:

- `DATABASE_URL`
- `DIRECT_URL` (Prisma CLI/migrations)
- `NEON_AUTH_BASE_URL`
- `NEON_AUTH_COOKIE_SECRET`
- `NEON_ADMIN_EMAILS` (one owner email only)
- `NEXT_PUBLIC_SITE_URL` (canonical origin; required by Production recovery/setup links)
- `NEON_BRANCH`
- `NEON_BRANCH_ID`
- `NEON_ADMIN_INITIAL_SETUP_ENABLED` (temporary, server-only; Production only during first setup)

Never prefix the setup flag or other secrets with `NEXT_PUBLIC_`. Production's `NEON_AUTH_BASE_URL`, database URLs, branch name/ID, cookie secret, owner email, and canonical site origin must match the Production branch and domain. Do not copy Development values into Production.

## Inspect and configure each Neon Auth branch

First inspect the target branch, then make the branch configuration changes manually after reviewing the output. These reads do not modify Auth:

```bash
neon neon-auth status --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME>
neon neon-auth config email-password get --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME>
neon neon-auth oauth-provider list --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME>
neon neon-auth plugins list --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME>
```

The installed CLI 9.15.5 has no Auth user-list command. Use the Neon Console SQL Editor against the selected branch for a read-only inventory:

```sql
SELECT id, email, "emailVerified"
FROM neon_auth.user
ORDER BY "createdAt";
```

Compare the result with `NEON_ADMIN_EMAILS` without copying user data into a public log. If there are no users, the owner may be created once. If exactly one user matches the owner, reuse it. If any other or multiple identities exist, stop for manual review.

For each Development, Preview, and Production branch, enable password authentication, require verification, and disable new email/password signups:

```bash
neon neon-auth config email-password update \
  --project-id <PROJECT_ID> \
  --branch <BRANCH_ID_OR_NAME> \
  --enabled \
  --disable-sign-up \
  --require-email-verification
```

If the provider list contains any social OAuth provider, remove it after confirming it is not needed:

```bash
neon neon-auth oauth-provider delete \
  --project-id <PROJECT_ID> \
  --branch <BRANCH_ID_OR_NAME> \
  --provider-id <google|github|vercel|microsoft|apple|discord>
```

If OAuth Provider or Organization plugin configuration is enabled, disable it for each branch as well:

```bash
neon neon-auth config oauth-server update --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME> --no-enabled
neon neon-auth config organization update --project-id <PROJECT_ID> --branch <BRANCH_ID_OR_NAME> --enabled false
```

Review the plugin list and Neon Console **Settings → Better Auth** for Email OTP, Magic Link, Phone Number, OAuth Provider, Organization, and any other identity methods. This portfolio uses no such plugin. Disable any enabled method that can create an identity. The installed Neon CLI 9.15.5 exposes `plugins list` and `plugins get` for inspection; its `plugins` command has no generic disable operation. Use the branch's Neon Console settings for plugin changes where the CLI has no supported update command. Do not change Auth on an unintended branch.

The commands above were checked against installed Neon CLI 9.15.5 help. No Neon configuration mutation was executed for this implementation.

## Initial Production owner provisioning

1. Confirm the intended Neon project and Production branch ID in Neon Console. Confirm the Production database/Auth URLs and branch IDs are aligned with Vercel Production environment variables. Add the canonical Production domain as a trusted Auth domain, configure a reliable Production email provider, and disable Auth's Allow Localhost setting on Production.
2. Read the Production Auth users on that branch. Continue only if the branch has no users yet, or has exactly one user matching the intended owner. If any other or multiple identities exist, stop for manual review; never delete them automatically.
3. Set `NEON_ADMIN_EMAILS` to the single owner email in Vercel Production. Set the other Production environment variable names above to Production-specific values. Keep `NEON_ADMIN_INITIAL_SETUP_ENABLED` unset at this point.
4. Apply the reviewed Production Prisma migrations as a separate, deliberate release step. Do not run migrations from the Vercel build.
5. If the read-only inventory found zero users, create the Auth identity manually with the official CLI. If exactly one intended owner already exists, skip this step and reuse it:

   ```bash
   neon neon-auth user create \
     --project-id <PRODUCTION_PROJECT_ID> \
     --branch <PRODUCTION_BRANCH_ID_OR_NAME> \
     --email <OWNER_EMAIL> \
     --name "Kazi Mayzid"
   ```

   This command does not set a password. Never run it twice for the same owner, and never run it in an automated build or public request.
6. After confirming exactly one Production owner identity exists, temporarily set `NEON_ADMIN_INITIAL_SETUP_ENABLED=true` in **Vercel Production only** and redeploy. Open the Production `/admin/reset-password` setup page and request the link. The link goes to the canonical Production origin and the existing allowlisted owner only.
7. The owner sets a unique password and completes the email verification code flow. Verify the owner can sign in and reach `/admin/dashboard`; verify another authenticated email is denied and an unverified identity is denied.
8. Remove the setup flag (or set it to `false`) from Vercel Production and redeploy. Confirm `/api/admin/auth/initial-password` now returns unavailable, while `/admin/forgot-password` still permits owner recovery.

Do not use the setup flag as a public account-creation switch. It only sends a password-reset/setup email to the already existing allowlisted identity.

## Regular recovery

The public Forgot Password page posts to `/api/admin/auth/password-reset`. The server ignores any address other than the single configured owner and sends the provider's reset email only for that existing identity. Token validation and password changes stay with Neon Managed Auth; passwords are never read by this application. Email verification remains owner-only through `/api/admin/auth/verify-email` while the one-time setup flag is enabled. Keep setup completion and ordinary recovery conceptually separate; turning off the one-time setup flag does not disable the regular password-reset endpoint.

## Verification status

Automated tests cover the allowlist policy, rejected account-creation routes, setup flag defaults and Preview isolation, canonical email-link origins, and signed-out Admin auth routing. These checks do not inspect or modify Neon branch settings, provision the Production identity, or prove email delivery. Complete the manual Neon branch review and owner login flow above before considering Production ready.
