# Authentication security test report

## Automated mocked checks

`npm run test` passes 17 tests, including mocked active verified admin access, missing/error/expired/unverified/banned/non-allowlisted session denial, exact normalized single-owner allowlist behavior, signup/social/email-OTP auto-registration rejection, route preservation, new-password length and confirmation checks, reset-request success and failure handling, controlled-field cleanup timing, duplicate-submission gating, and a regression assertion that forgot-password does not call `reset()` on an async React event target.

## Code-reviewed boundaries

- `/admin/*` is protected by both the Next proxy and server admin layout/page checks.
- `/api/admin/session` and every private asset handler perform server-side session policy checks.
- Object Storage reads/list/upload/delete remain private, user-prefix constrained, and use a fixed bucket.
- The database health route returns generic status only.
- No Server Actions or other content/CV mutation handlers exist yet.

## Phase 5.3 live and browser checks (2026-12-08)

- Read-only development DB query: one configured owner exists, email verified, credential present. The owner setup is complete. No second account was created.
- Neon CLI read-only Auth config: email/password enabled, OTP verification required, signup disabled, session revocation on password reset disabled.
- Local unauthenticated probes: `/admin/dashboard` returned 307 to the sign-in flow; `/api/admin/session` returned 401; `/api/auth/sign-up/email` returned 403. The signup request used a synthetic `.invalid` address and was rejected before Neon.
- Browser: all three auth routes inspected at 1440px, 768px, and 375px. Shared visual system remained consistent and document/body widths did not overflow the viewport. Login empty-submit, recovery invalid-email, and reset mismatched-password states showed their expected inline errors and denied reactor state. The app ran from a disposable dev copy.
- Build: `npm run build` passed when run with execution permission for Next's TypeScript child output. The prior restricted run produced empty `--showConfig` output. Existing `.next`, `next-env.d.ts`, and generated Prisma output were restored after the build.
- Reset-token response includes `no-referrer` metadata; the client removes the token from the address bar after mount.

Correct-password sign-in, wrong-password rejection, authenticated dashboard access, logout/session invalidation, non-allowlisted live user sign-in, email delivery, a real reset token, expiry rejection, successful reset, and session revocation were not exercised. The owner has not authorized a password change, so no reset email was requested and no reset token was consumed. These require owner-controlled credential entry and, for reset completion, explicit action to change the password. Browser reduced-motion CSS was reviewed but not emulated; live loading states were not triggered.

## Neon development changes

Required email verification and OTP delivery are enabled; email/password signup is disabled through the Neon CLI on `development`. Google was removed after confirming zero users and zero Google-linked accounts. Localhost remains allowed and no explicit trusted domains were added. Production configuration was not targeted. No paid service, project, branch, database, or migration was created during this phase.

The development email/password configuration read-only shows verification method `otp`, required verification enabled, signup disabled, auto-sign-in-after-verification enabled, verification mail on signup enabled, verification mail on sign-in disabled, and session revocation on reset disabled. The CLI exposes no password-length setting. Better Auth documents the managed default as 8–128; no owner password was changed to probe the live policy.
