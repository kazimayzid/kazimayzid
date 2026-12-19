# Phase 4A — Email Notification Infrastructure Audit

**Project:** `mayzid`
**Scope:** Read-only audit of owner notifications for public contact submissions.
**Implementation status:** No application code, environment, database, or provider was changed. No email was sent. The repository had no pre-existing working-tree changes when this audit began.

## Executive summary

The project does not currently have an application-level transactional email provider or notification sender. `package.json` includes Neon Auth for authentication but no Resend, Postmark, SendGrid, Nodemailer, or AWS SES mail-sending dependency. Existing email calls are narrowly for Neon Auth password reset and verification OTP; they are not an application notification interface.

Contact submissions are validated and persisted by `POST /api/contact`. `submitContactMessage()` completes its transaction before the API returns `201`, but the route does not enqueue or send an email. A safe integration should commit the message and a durable notification outbox row in the same transaction, then attempt delivery after commit. A notification error must be recorded and retried without changing the already-successful contact response.

**Recommendation:** Resend is a good fit for this small Next.js/Vercel project: it provides a Node SDK/API, scoped sending API keys, provider response identifiers, and email request idempotency. Its official pricing currently lists 3,000 transactional emails/month with a 100/day cap on Free; Postmark is a credible alternative but its official pricing currently lists 100/month on Free and a $15/month 10,000-email plan. Pricing is time-sensitive and should be rechecked before implementation. ([Resend pricing](https://resend.com/pricing), [Postmark pricing](https://postmarkapp.com/pricing/))

## 1. Existing email infrastructure

### Confirmed findings

- `package.json` has no application email SDK or SMTP client. The dependencies include `@neon/auth`, but not `resend`, `postmark`, `@sendgrid/mail`, `nodemailer`, or an SES mail client. See [`package.json`](../../package.json#L24).
- Existing email operations are Neon Auth operations:
  - `src/app/api/admin/auth/verify-email/route.ts` calls `auth.emailOtp.sendVerificationOtp()` and `auth.emailOtp.verifyEmail()`.
  - `src/app/api/admin/auth/initial-password/route.ts` and `src/app/api/admin/auth/password-reset/route.ts` call Neon Auth's `auth.requestPasswordReset()`.
  - `src/lib/auth/server.ts` constructs the Neon Auth server client from `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`.
- These are password-management and verification flows provided through the Auth integration. No source file defines a general application email sender, notification template, or provider response handling for contact messages. The Auth integration should not be treated as a reusable transactional email API.
- Environment validation in `src/lib/env.ts` validates `DATABASE_URL`, optional `DIRECT_URL`, and optional `NEXT_PUBLIC_SITE_URL`; there are no mail-provider variables today. `NEXT_PUBLIC_SITE_URL`, when set, must be a valid URL. See [`src/lib/env.ts`](../../src/lib/env.ts#L8).
- Contact persistence is separate from notification: `handleContactPost()` calls `dependencies.submit()` and returns `201` when it receives `created`; there is no email call after that result. See [`src/server/contact-api.ts`](../../src/server/contact-api.ts#L188).
- `submitContactMessage()` runs the advisory lock, rate-limit count, and message create inside one Prisma transaction. It currently discards the created record's ID and returns only `{ status: "created" }`. See [`src/server/contact-submission.ts`](../../src/server/contact-submission.ts#L33).

### Provider capability assessment

There is no existing application provider to assess for sender verification, owner delivery, or notification outcome handling. Neon Auth currently handles its own authentication email actions, but code evidence only confirms those specific calls; it does not establish a supported application-notification sending facility.

## 2. Recommended provider

### Resend

Resend best matches the project's current stack and low expected volume:

- It documents an official Node SDK and Next.js/App Router integration, as well as direct REST API use. ([Resend with Next.js](https://resend.com/nextjs))
- API credentials are sent server-side as bearer credentials. Resend documents sending-only keys that can be restricted to a domain, which is preferable to a full-access key. ([API key permissions](https://resend.com/changelog/new-api-key-permissions), [Email API](https://resend.com/features/email-api))
- Send requests return a provider response that can be stored as a provider message ID; provider errors can be handled server-side. The integration should normalize provider errors and persist safe error codes only.
- Resend supports an idempotency key for email sends. Its documentation states duplicate requests with the same key return the original result and that keys are retained for 24 hours. ([Idempotency keys](https://resend.com/changelog/idempotency-keys))
- Current listed Free tier: 3,000 emails/month, capped at 100/day, and up to three verified domains. Current listed Pro tier: $20/month for 50,000 emails/month. Verify plan limits before adopting. ([Pricing](https://resend.com/pricing), [Free-domain allowance](https://resend.com/changelog/three-domains-on-the-free-tier))
- Development can use Resend's documented test addresses to simulate delivered, bounced, or complained events without sending to a real visitor or changing a real domain's reputation. ([Test emails](https://resend.com/changelog/sending-test-emails))

### Alternative: Postmark

Postmark is a reasonable transactional-email alternative with a testing-oriented free tier. Its current official price page lists 100 emails/month free and $15/month for 10,000 emails. It may suit a team prioritizing its transactional email product and reporting, but Resend's larger listed Free allowance and documented send idempotency are a closer fit for this site's likely volume and retry requirement. ([Postmark pricing](https://postmarkapp.com/pricing/))

No provider account was created and no current provider credentials exist in the repository.

## 3. Account, sender, and environment setup

Before production sending, an owner would need to create a provider account, add a domain or sending subdomain they control, and publish the provider's required DNS authentication records. Resend identifies SPF and DKIM as required for sender authentication and recommends DMARC for deliverability; exact DNS values must come from the provider dashboard. ([Resend deliverability guidance](https://resend.com/guides/email/deliverability/why-emails-go-to-spam), [Domain verification](https://resend.com/changelog/domain-verification-events))

Recommended server environment variables, names only:

| Variable | Purpose | Current state |
|---|---|---|
| `RESEND_API_KEY` | Server-only, preferably sending-only and restricted to the verified sender domain | Not present in current validation or `.env.example` |
| `CONTACT_NOTIFICATION_FROM` | Fixed verified sender, e.g. a notification mailbox on the verified domain | Not present |
| `NEXT_PUBLIC_SITE_URL` | Existing canonical application origin used to build `/admin/messages` link | Already supported as optional URL in `src/lib/env.ts`; should be set to the canonical origin in Production |
| `NEON_ADMIN_EMAILS` | Existing single-owner allowlist; source of the one notification recipient | Already exists; never send it to client code |
| `CRON_SECRET` | Only if a scheduled outbox-drain route is selected | No current application reference found |

`RESEND_API_KEY`, `CONTACT_NOTIFICATION_FROM`, and any cron secret must be read only by server-only code and excluded from `NEXT_PUBLIC_*`. Create separate Development/Preview and Production secrets as appropriate. Do not put the owner recipient in a client component or allow the visitor request to choose it.

The existing `NEXT_PUBLIC_SITE_URL` variable is public by naming convention and is optional today. It is not a secret, but Production notification code should validate it as an absolute canonical origin and construct the Admin link from that fixed configuration, not from the request `Host` header. `src/server/initial-owner.ts#getAdminAuthOrigin()` already validates request origin against this configured URL for Auth routes; it is evidence of an existing origin policy, not a mailer.

## 4. Owner recipient configuration

`src/server/admin-policy.ts#getSingleAdminEmail()` reads `NEON_ADMIN_EMAILS`, normalizes the value, requires exactly one comma-separated entry, and checks a basic email shape. `resolveAdminAccess()` also requires a live, unexpired, verified, unbanned session whose normalized email exactly matches that allowlist. See [`src/server/admin-policy.ts`](../../src/server/admin-policy.ts#L8).

This is appropriate as the source of the single recipient: it avoids hardcoding an address and rejects missing, malformed, or multiple-owner configuration. Use it only inside a server-only notification sender. Never accept `to`, `cc`, or `bcc` from the public request. Do not expose the allowlist value to client components. If the helper's module boundary is considered too broad for mail code, add a tiny `server-only` notification-recipient wrapper that calls `getSingleAdminEmail()` rather than duplicating parsing rules.

## 5. Recommended notification architecture

### Durable outbox is preferred

The safest design is a separate outbox record committed atomically with `ContactMessage`:

1. Keep the existing validation, same-origin guard, per-email advisory lock, rate limit, and transaction.
2. In that transaction, create `ContactMessage`, retain its generated ID, and create one pending `ContactEmailOutbox` record for the event `OWNER_NEW_CONTACT`.
3. Commit both records. This makes the message and its notification intent durable together.
4. After commit, try to process that outbox item promptly. Await the provider request within the API request if practical, but catch delivery errors; return the existing successful `201` for the persisted message even if the email provider is down.
5. A recovery worker retries due pending/failed jobs. Do not rely on an unawaited “fire-and-forget” promise after returning from a Vercel function; the execution may stop when the response completes.
6. Use a stable provider idempotency key derived from the outbox row or message ID. A unique database constraint and atomic claim/lease prevent two workers from sending the same queued notification concurrently.

Resend idempotency keys reduce duplicate sends for retried calls within the provider's documented 24-hour window. They do not provide unlimited exactly-once delivery across the database/provider boundary. If the provider accepted a send but the application crashed before recording that result, retries beyond the provider key-retention window can still be ambiguous. Store an `OUTCOME_UNKNOWN`/manual-review state for ambiguous timeout cases or check provider activity before a late retry. Describe this as durable at-least-once processing with duplicate mitigation, not an absolute exactly-once guarantee.

### Visitor retry semantics

The current public rate limit allows up to three messages per normalized email in 15 minutes; it does not deduplicate the same HTTP request. See [`src/server/contact-submission.ts`](../../src/server/contact-submission.ts#L57). One outbox row per persisted message prevents duplicate processing of that row, but a visitor retry that creates a second `ContactMessage` will correctly create a second notification unless submission idempotency is also added.

For safe POST retries, introduce an opaque client submission idempotency key that remains stable while retrying a single form attempt, persist/enforce it with a unique constraint, and return the original submission result for repeats. Do not deduplicate only by matching message text/email; a visitor may legitimately send the same text twice. This is a separate change from the notification outbox and should be tested with the existing rate-limit behavior intact.

### Recovery and observability

- Persist states such as `PENDING`, `PROCESSING`, `SENT` (provider accepted), `FAILED`, and `OUTCOME_UNKNOWN`, plus attempt count, `nextAttemptAt`, `lastAttemptAt`, `acceptedAt`, provider message ID, and a sanitized failure code. Use a lease/claim timestamp so a crashed worker's `PROCESSING` job becomes retryable after the lease expires.
- Retry transient network failures, provider 429s, and 5xx errors with bounded exponential backoff and jitter. Do not retry permanent sender/configuration 4xx errors continuously; keep them visible for operator correction and manual retry.
- Provide an owner-only retry action in the existing Admin Messages inbox, or use a scheduled Vercel job plus a protected drain route. The current Admin message routes already use `getAdminAccess()` and same-origin mutation validation in [`src/server/contact-message-routes.ts`](../../src/server/contact-message-routes.ts#L16); any manual retry endpoint should follow that pattern. A scheduled route must authenticate with a server-only cron secret.
- Store provider acceptance separately from actual delivery. Provider API success means accepted for sending, not guaranteed inbox delivery. If durable delivered/bounced status is needed, verify provider webhook signatures and update status by provider message ID. Avoid storing raw provider response bodies.
- Logs should include event name, outbox/message ID, attempt number, stage, provider error class/code, and provider request ID when safe. Never log the contact body, owner email, sender email, API key, reset token, or raw provider error payload.

## 6. Database design recommendation

The existing `ContactMessage` model at [`prisma/schema.prisma`](../../prisma/schema.prisma#L215) includes visitor content, lifecycle status (`NEW`/`READ`/`REPLIED`/`ARCHIVED`), and timestamps, but has no notification state. Do not overload the Admin inbox status with delivery state: a message can be `READ` while its email is pending, or email-delivered while still `NEW`.

**Recommend a dedicated outbox model** for reliability and separation of concerns. Suggested fields:

- `id`, `contactMessageId`, event/type, `status`, `attemptCount`
- `nextAttemptAt`, `lastAttemptAt`, `leaseUntil`, `acceptedAt`, `deliveredAt`/`bouncedAt` if webhook tracking is implemented
- `provider`, `providerMessageId`, `lastErrorCode` (sanitized, bounded)
- `createdAt`, `updatedAt`
- Unique constraint on `(contactMessageId, eventType)` and indexes on `(status, nextAttemptAt)`

The outbox should reference the message with a deliberate delete policy. Since Admin users can delete messages, decide whether to cascade-delete a completed outbox row, retain a minimal audit record without visitor content, or restrict deletion while an item is pending. Do not duplicate message body/recipient in an outbox JSON payload; load the contact record at send time and use the current single-owner allowlist. This avoids a second copy of PII and allows owner address rotation.

For this single notification type, adding `notificationStatus` columns directly to `ContactMessage` is a smaller schema change, but it couples operational mail retries to inbox records and leaves less room for additional durable notifications. It is acceptable only if the implementation intentionally keeps one notification per message and implements retry claiming, attempts, provider ID, and safe error state there. The outbox model is the stronger reliability boundary.

No schema recommendation here was implemented, and no migration was created.

## 7. Email template structure and security

Recommended owner-only message:

- Subject: fixed text plus the validated inquiry type, e.g. `New portfolio contact — Project inquiry`.
- Sender name and sender email displayed as text.
- Inquiry type from the validated enum.
- A short, bounded message preview (for example, first 300–500 characters) and a clear indication that the full message is available in Admin.
- Submission timestamp formatted server-side from `createdAt`.
- Link built from the validated configured canonical origin plus `/admin/messages`.
- Include a plain-text body even if an HTML alternative is sent.

Escape every visitor-controlled value for its HTML context, including the name, email, and preview. Prefer rendering text through a template system that escapes by default; do not concatenate untrusted strings into raw HTML or use `dangerouslySetInnerHTML`. Do not set `From` or arbitrary headers from visitor input. Keep the sender fixed to `CONTACT_NOTIFICATION_FROM`, recipient fixed to the one owner allowlist, and do not send automatic visitor replies in this phase. Store the complete content in Neon and keep only a preview in the email to reduce external data exposure.

## 8. Implementation order and testing strategy

1. Add a server-only mail provider interface and configuration validation; fail closed for email sending while leaving contact persistence enabled. Add `RESEND_API_KEY`, `CONTACT_NOTIFICATION_FROM`, and require the configured canonical app origin in Production.
2. Add the outbox model and migration through the existing Prisma migration workflow. Test migration and rollback/recovery behavior on Development before Production approval.
3. Extend contact persistence to create the contact and outbox row atomically and return the message/outbox IDs. Keep the advisory lock and current rate limit unchanged.
4. Implement template escaping, bounded preview, fixed owner recipient, canonical Admin URL, and provider-specific mapping for accepted IDs and safe errors.
5. Process the outbox after commit without allowing email failure to change the public success status. Add retry claiming, backoff, lease expiry, admin retry UI or protected scheduled worker, and stable provider idempotency keys.
6. Add visitor request idempotency to prevent a network retry from creating a second message and second notification. Keep it distinct from the provider request idempotency key.
7. Add tests for provider success/error/timeout, DB rollback, persisted message with failed email still returning success, one outbox row per event, duplicate public request keys, concurrent workers, retry limits, safe logs, escaped HTML, fixed owner recipient, and canonical link origin.
8. Run a Development smoke test using a Resend test recipient or a controlled verified sender/owner address; verify both the persisted message and outbox state, provider response ID, retry behavior, and Admin inbox link. Then verify Production DNS/sender setup and environment independently before enabling notifications in a deployment. No tests or emails were run for this audit.

## 9. Exact files inspected

- `package.json`
- `.env.example` (variable names and comments only)
- `src/lib/env.ts`
- `src/lib/auth/server.ts`
- `src/server/admin-policy.ts`
- `src/server/admin.ts`
- `src/server/initial-owner.ts`
- `src/server/contact-api.ts`
- `src/server/contact-submission.ts`
- `src/server/contact-message-api.ts`
- `src/server/contact-message-routes.ts`
- `src/server/contact-messages.ts`
- `src/app/api/contact/route.ts`
- `src/app/api/admin/auth/verify-email/route.ts`
- `src/app/api/admin/auth/initial-password/route.ts`
- `src/app/api/admin/auth/password-reset/route.ts`
- `src/app/admin/messages/page.tsx`
- `src/components/admin/messages/ContactMessageActions.tsx`
- `src/components/admin/messages/ContactMessageList.tsx`
- `src/components/admin/messages/MessageRefreshButton.tsx`
- `prisma/schema.prisma`
- `tests/backend.test.ts`

The audit did not inspect Vercel or provider account settings, DNS records, runtime environment values, or database contents. No credentials or secret values were read or reported. Provider price/feature statements above are based on the linked official pages and may change.
