# Authentication implementation

**Status:** The single allowlisted development owner exists, has a credential, and is email-verified (read-only database check, 2026-12-08). Password setup is complete. Live sign-in and reset email delivery are not verified in this stabilization run. All Neon changes described here apply to development only.

## Existing integration

The project retains `@neon/auth` 0.8.2 with `createNeonAuth` in `src/lib/auth/server.ts`, the existing browser auth client, `auth.handler()` in the catch-all API route, and the Next.js 16 `proxy.ts` middleware. No additional auth provider or Prisma auth model was added. The API route now blocks all `/sign-up/*` paths, social sign-in, email OTP sign-in, and sign-in OTP requests (these can register new users). It leaves email/password sign-in, sign-out, session, password-reset, and email-verification paths routed to Neon.

## Development provider settings

Development email/password authentication uses required OTP email verification and requests verification on sign-up. The Neon CLI confirms `Disable Sign Up: true`; public sign-up is also blocked in the app proxy. The Google provider was removed after read-only checks confirmed zero users and zero Google-linked accounts. Email OTP sign-in remains blocked; email-verification OTP is exposed only through an owner-pinned server route. Neon does not provide per-email allowlisting across every provider; do not enable another provider without a matching signup policy ([Neon Auth flow](https://neon.com/docs/auth/authentication-flow), [Neon CLI Auth config](https://neon.com/docs/cli/neon-auth), [Email OTP docs](https://better-auth.com/docs/plugins/email-otp)). No production Auth configuration was changed.

The built-in shared email provider is used; no custom or paid mail service was configured. Its real delivery and rate behavior still need an owner-controlled email test. Localhost is allowed on development; no explicit trusted domain or wildcard was added. Production must receive its exact deployed origin before release.

## Sign-in and sessions

Email/password sign-in uses the Neon Auth browser SDK. The UI reports generic failures and validates the resulting session through `/api/admin/session` before navigating. A safe same-origin `/admin` redirect may be honored; all other redirect values fall back to `/admin/dashboard`. Unauthorized sign-in is signed out and receives the same generic failure message.

Neon Auth owns HttpOnly session cookies and refresh behavior. The server signed-session cache is set to one second; this is a local cache TTL, not the Neon session expiration. The app does not put session tokens in localStorage or expose cookies to client code. The existing server cookie signing secret remains server-only. Protected admin pages fetch and recheck the session server-side. Logout calls Neon Auth sign-out and refreshes the router. The Neon CLI does not expose a session duration setting, and actual cookie flags/expiry still need a signed-in browser session to verify.

## Storage and diagnostics

Admin pages and the private asset list, read, upload, and delete handler require server-side admin authorization. Mutations also require a same-origin `Origin` and an acceptable Fetch Metadata value. The `uploads` bucket remains private and the bucket name and S3 credentials remain server-side. The database health endpoint remains a generic `SELECT 1` check with no connection data or SQL errors in its response.

## Initial password setup

The development CLI created the single user from `NEON_ADMIN_EMAILS`. A read-only query on 2026-12-08 confirmed exactly one owner row, verified email, and an existing credential; the configured branch guard matched development. `/auth/set-initial-password` is restricted to that owner, consumes a Neon reset token for an 8–128 character password, then verifies the owner's email. It does not create accounts or accept an email from the browser. This stabilization did not request another setup or reset email and did not change the owner's password.

## Password reset regression and policy

The forgot-password UI previously called `event.currentTarget.reset()` after awaiting its request. React clears `currentTarget` after event dispatch, so the async continuation read `reset` from `null` after the password-reset endpoint had already returned success. This made an accepted email request appear to fail in the UI. The exact dispatch behavior is present in the installed React DOM implementation; a live browser console trace was unavailable in this run. The email field is now React-controlled and is cleared only after an accepted response; failed requests keep the entered value. A per-component submission gate prevents duplicate requests.

New/reset passwords use a shared application validator and input bounds of 8–128 characters, with exact confirmation matching. The existing-password sign-in field has no minimum length constraint. After Neon confirms reset and required owner email verification completes, the page reports success and redirects to `/admin/login`.

The Neon CLI and its documented `email-password` configuration expose enablement, verification, signup, and session-revocation options; neither exposes minimum/maximum password length. The development branch was read-only checked: email/password is enabled; OTP verification is required; signup is disabled; auto-sign-in after verification and verification email on signup are enabled; verification email on sign-in and session revocation on reset are disabled. Neon Managed Auth is Better Auth; its documented default is minimum 8 and maximum 128 characters. The UI matches that default. The managed runtime's effective length limit was not tested by changing the owner's password, and no unsupported setting or direct auth-table edit was used.

## Verification limits

The automated suite covers password length boundaries and matching, recovery request success/failure, email cleanup behavior, duplicate submission prevention, and the async event-target regression. Phase 5.3 also passed lint, typecheck, and all 17 tests. An elevated `npm run build` passed. The earlier empty TypeScript `--showConfig` output was caused by the restricted execution environment's child-process pipe capture; Next 16.5.1 supports TypeScript 5.1+ and this app uses TypeScript 5.9.3. No TypeScript settings or build scripts were weakened or replaced.

The 2026-12-08 browser review inspected login, forgot-password, and reset-password at 1440px, 768px, and 375px; the routes shared the auth shell, fonts, fields, buttons, reactor and background effects, and had no horizontal overflow. Invalid login/recovery input and password mismatch showed denied-state feedback. Reduced-motion behavior was verified in the CSS rules, but not via browser preference emulation. Loading UI, wrong-password rejection, successful owner login, dashboard after login, logout invalidation, actual reset email delivery, token expiry, successful credential update, and Neon session revocation remain unverified. No reset email was sent in this run. Reset-password now sends `Referrer-Policy` metadata as `no-referrer` to keep reset tokens out of downstream referrer headers; the client also removes the token from the URL after mount. See [test report](AUTH_SECURITY_TEST_REPORT.md) and [bootstrap guide](AUTH_BOOTSTRAP_GUIDE.md).
