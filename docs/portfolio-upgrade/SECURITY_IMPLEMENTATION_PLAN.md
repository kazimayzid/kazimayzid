# Security implementation plan

No authentication/backend exists to secure today. Apply these controls only as backend phases are implemented.

1. **Admin authentication:** provision admin account out of band; no public signup. Use Better Auth with secure, httpOnly, sameSite cookies, secure flag in production, strong password hashing and session expiry/revocation. Add MFA if supported and needed. Keep auth route server-side.
2. **Authorization:** define minimal `ADMIN` role; fail closed. Check session and role inside every Server Action, Route Handler and DAL write/read that handles drafts/messages/settings. Middleware/proxy can redirect but cannot be the sole control.
3. **Data boundaries:** public query methods return published, explicitly selected fields. Keep Prisma and secrets in server-only modules. Do not serialize private emails, drafts, message records, auth fields or provider credentials to public components.
4. **Validation:** Zod schemas on server for contact/admin input, URLs, enum statuses, lengths and optional fields. Treat HTML/rich text as untrusted; sanitize/render safely. Parameterized ORM access; never build SQL from strings.
5. **Contact anti-abuse:** strict input length/content limits, rate-limit by IP/account with privacy-aware storage, honeypot or challenge if abuse occurs, origin/CSRF protections for cookie-auth mutations. Persist first; notification failure must not lose message. Retention and deletion process required.
6. **Uploads:** allowlist content types and extensions; verify signatures, byte size and PDF validity; random/provider IDs; signed upload policy; never trust browser MIME. Admin-only upload; private secrets on server. Scan if threat model warrants. CV publicly downloadable only through deliberately public active asset URL.
7. **Secrets/database:** environment secret names only in docs; use deployment secret store, rotate credentials, least-privilege DB role, TLS, pooled/serverless connection strategy. Never commit `.env` or render keys to browser.
8. **Email:** send only server-side; verify sender/domain; escape user-supplied content; rate-limit; do not put message body in logs; handle provider rejection/quota exhaustion without charging overages.
9. **Operational controls:** HTTPS, security headers/CSP, dependency update review, backup/export plan, audit logs for admin changes, error reporting without PII/secrets. Verify hosting supports controls before launch.

Threat model should be revisited once host, admin count, upload flow and public content format are decided.
