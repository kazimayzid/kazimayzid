# Telegram Notification Production Readiness Audit

**Project:** `mayzid`  
**Audit date:** 2026-12-19  
**Scope:** Read-only source, schema, documentation, and isolated test review. No database, Telegram API, Vercel, or Production environment access was performed.

## A. Executive Summary

**NO-GO — Important issues must be fixed before Production preparation.**

Two implementation issues block a safe operational handoff: the retry route is in a filesystem directory containing literal single-quote characters, so it does not correspond to the URL called by the Admin UI; and the lease lifecycle has no per-attempt fencing, allowing a slow expired worker and an explicitly confirmed retry to both send and overwrite each other's status. The setup guide also states that the outbox migration has not been generated or applied, which conflicts with the supplied current Development state.

The successful Development Telegram test described in the task context is useful evidence that one configured path worked once. It does **not** prove Production readiness, Production credentials, Production migration status, delivery under failure, or safe retry behavior.

## B. Findings by Severity

### F-01 — Admin retry route filesystem path does not match the UI URL

- **Severity:** HIGH
- **Confidence:** Confirmed
- **Blocks Production:** Yes, until corrected and verified.
- **Evidence:** The actual file is `src/app/api/admin/messages/'[id]'/notification/route.ts` (the single quotes are literal directory-name characters). It exports `POST` at lines 8–10. The client calls `/api/admin/messages/${encodeURIComponent(messageId)}/notification` in `src/components/admin/messages/TelegramNotificationActions.tsx:31–35`.
- **Observed behavior:** Next.js App Router route segments are derived from directory names. A directory named `'[id]'` is not the `[id]` dynamic segment expected by that URL. The retry control will therefore not reliably reach this route at the advertised URL (normally it will return 404); the route's authorization code cannot help if the route is not matched.
- **Recommended correction:** Put the route under the exact `[id]` directory used by the sibling message route, then verify the generated route and an owner-authorized retry request. Preserve same-origin checks and owner authorization.

### F-02 — An expired attempt can race a confirmed retry; no attempt fencing protects final writes

- **Severity:** HIGH
- **Confidence:** Confirmed race in code; occurrence depends on timing.
- **Blocks Production:** Yes, because duplicate owner notifications and incorrect final state are possible.
- **Evidence:** The lease is 20 seconds (`src/server/telegram-notifications.ts:12–14`), while the provider request timeout is 8 seconds (`:61–63`). A later processor changes expired `PROCESSING` to `OUTCOME_UNKNOWN` (`:211–221`). An explicitly confirmed retry changes `OUTCOME_UNKNOWN` to `PENDING` (`:321–330`) and can claim a new `PROCESSING` attempt. The old worker's final updates check only `id` and `status === PROCESSING` (`:261–273`, `:277–281`, `:292–295`); there is no attempt/version token or lease-owner predicate.
- **Observed behavior:** If attempt A is still running when its lease expires, a second request can mark it unknown; the owner can confirm and start attempt B. Both external calls may then reach Telegram. Attempt A can also update attempt B's `PROCESSING` row because the final predicate does not distinguish attempts. The timeout duration being shorter than the lease reduces ordinary overlap but does not fence delayed/suspended workers or delayed response processing.
- **Recommended correction:** Make claim ownership generation-specific and include that ownership token (or an equivalent monotonic attempt identity) in every final state update. Do not let a stale attempt update a later claim. Keep `OUTCOME_UNKNOWN` confirmation and document that Telegram itself does not supply a general `sendMessage` idempotency key.

### F-03 — Setup documentation contradicts the supplied Development migration state

- **Severity:** HIGH
- **Confidence:** Confirmed documentation mismatch.
- **Blocks Production:** Yes, as a deployment handoff blocker; the current text could cause operators to generate/apply another migration or follow the wrong sequence.
- **Evidence:** `docs/portfolio-upgrade/TELEGRAM_NOTIFICATION_SETUP.md:57–67` says no migration was generated/applied and instructs the reader to run `prisma migrate dev --name contact_telegram_notification_outbox`. The task context says migration `20261219030548_telegram_notification_outbox` is generated and applied to Development, with seven migrations and no schema difference.
- **Observed behavior:** Documentation is stale relative to the supplied state. The report did not independently query Development, in accordance with the read-only restrictions.
- **Recommended correction:** Update the operator guide to identify the existing migration and distinguish the user-reported Development status from Production prerequisites. Do not run another migration or use `migrate dev` against Production.

### F-04 — Notification delivery is awaited in the public request

- **Severity:** MEDIUM
- **Confidence:** Confirmed.
- **Blocks Production:** No by itself; operational latency risk.
- **Evidence:** `src/server/contact-api.ts:210–216` awaits notification processing after persistence. `src/server/telegram-notifications.ts:61–63` sets an 8-second abort timeout.
- **Observed behavior:** Contact and outbox persistence are already committed before Telegram is called, and notification exceptions do not change the visitor response from HTTP 201. However, the response is delayed by Telegram/network latency (up to the configured timeout, and potentially additional platform/database work). A serverless request may time out before the visitor receives the 201 even though the message is durable. The submission key helps same-page retries reuse the persisted record.
- **Recommended correction:** For higher reliability, move delivery to a durable asynchronous worker/queue in a separately scoped future change, or explicitly accept and monitor the request-latency tradeoff. This audit did not add a worker or cron.

### F-05 — `FAILED` does not distinguish permanent failures from retryable failures in the Admin UI

- **Severity:** MEDIUM
- **Confidence:** Confirmed.
- **Blocks Production:** No, but increases noisy/manual retries.
- **Evidence:** Provider classification sets `retryable` in `src/server/telegram-notifications.ts:78–89`; nonretryable results set `nextAttemptAt` to `now` (`:285–296`). The UI considers any due `FAILED` row below the attempt limit eligible (`src/components/admin/messages/TelegramNotificationActions.tsx:50–67`). The retry API does not persist or expose retryability separately.
- **Observed behavior:** A permanent configuration error or rejected request (for example, invalid credentials) can immediately show a retry action. The attempt cap limits this to five sends/attempts, but it cannot fix unchanged configuration.
- **Recommended correction:** Persist or otherwise represent retry eligibility/reason and guide the owner to correct configuration before retrying permanent failures. Keep the attempt cap.

### F-06 — Failure to auto-mark a message READ has no automatic client retry

- **Severity:** LOW
- **Confidence:** Confirmed.
- **Blocks Production:** No.
- **Evidence:** `ContactMessageActions.tsx:56–60` sets `autoReadStarted.current = true` before starting the status request. If the request fails, the ref remains set, so the effect does not retry during that mount. The explicit “MARK AS READ” button remains available while status is NEW (`:76`). The API mutation is owner-authorized and same-origin checked (`src/server/contact-message-api.ts:99–120`); the service uses a transaction and conditional update (`src/server/contact-messages.ts:142–170`).
- **Observed behavior:** A successfully opened NEW message is automatically marked READ; a transient failure leaves it NEW and surfaces an error/manual action. The server-side status transition preserves `readAt` and rejects stale concurrent updates.
- **Recommended correction:** If desired, allow a failed auto-read attempt to be retried on a later effect/re-entry, while retaining the explicit action and server-side compare-and-set protection.

### F-07 — Delete can cascade away an outbox record while a send is in flight

- **Severity:** LOW
- **Confidence:** Confirmed race possibility.
- **Blocks Production:** No, but weakens delivery audit history.
- **Evidence:** The outbox relation uses `onDelete: Cascade` (`prisma/schema.prisma:253–272`; migration FK at `prisma/migrations/20261219030548_telegram_notification_outbox/migration.sql:47–48`). Admin deletion removes the contact row transactionally (`src/server/contact-messages.ts:174–182`). Sending happens outside the claim transaction (`src/server/telegram-notifications.ts:241–259`), and the success update ignores the affected row count (`:261–274`).
- **Observed behavior:** If an owner deletes a message during an in-flight Telegram request, the outbox row can be deleted before Telegram accepts. The processor then returns `SENT` even if its update affected zero rows, leaving no notification audit record. This requires a concurrent deletion and send.
- **Recommended correction:** Consider preventing deletion while PROCESSING or preserving an audit/tombstone record until delivery resolves. Decide intentionally whether deletion means historical notification state should also be deleted.

### I-01 — No automatic outbox drain exists

- **Severity:** INFORMATIONAL
- **Confidence:** Confirmed and intentionally within scope.
- **Blocks Production:** No, provided the manual recovery process is accepted.
- **Evidence:** The task context states there is no cron/worker; source exposes immediate processing and owner retry, but no scheduled dispatcher. `FAILED` retries are eligible only through the Admin UI/API.
- **Observed behavior:** Failed or interrupted work does not run again automatically. Pending/failed entries need a later request or an owner retry. An expired PROCESSING item is converted to OUTCOME_UNKNOWN only when `processContactNotification` is invoked again; no invocation means it can remain PROCESSING indefinitely.
- **Recommended correction:** Keep a documented owner recovery procedure and monitoring. A durable worker/cron would require a separate design and authorization review and is outside this audit.

## C. Reliability Assessment

| Current state | Transition / trigger | Result and assessment |
|---|---|---|
| New contact | Contact row and outbox row created in one Prisma transaction | Atomic; outbox starts `PENDING`. Failure in either create rolls back both (`contact-submission.ts:53–127`). |
| `PENDING` | Immediate post-commit notification processing claims due row | `PROCESSING`; attempt count and last attempt time incremented before calling Telegram (`telegram-notifications.ts:223–245`). |
| `PROCESSING` | Telegram returns a valid accepted response | `SENT`, message ID and accepted time stored (`:261–274`). No `SENT` is written before provider acceptance. |
| `PROCESSING` | Definite provider rejection | `FAILED`, safe code stored; 429/5xx use bounded backoff when attempts remain (`:78–89`, `:285–296`). |
| `PROCESSING` | Timeout, network exception, or malformed/unconfirmed success response | `OUTCOME_UNKNOWN`; no automatic resend (`:74–76`, `:91–99`, `:277–282`). |
| `PROCESSING` | A later invocation finds expired lease | `OUTCOME_UNKNOWN`; no send in that invocation (`:211–221`, `:248`). Without a later invocation the row stays PROCESSING. |
| `FAILED` | Owner retries after `nextAttemptAt`, while below five attempts | New claim if the atomic `updateMany` wins. Concurrent ordinary retries are claim-gated. Permanent errors can still appear retryable in the UI (F-05). |
| `OUTCOME_UNKNOWN` | Owner confirms possible duplicate | Row moves to PENDING then is processed. Conditional update prevents two confirmations from both releasing the same current unknown state, but it does not fence an old worker from a later PROCESSING state (F-02). |
| Any status | Contact message deleted | Cascade deletes outbox too; an in-flight external send can outlive the audit row (F-07). |

### Submission transaction and idempotency

`submitContactMessage()` uses one transaction for the email advisory lock, optional submission-key lock, idempotency lookup, rate-limit count, ContactMessage create, and outbox create (`src/server/contact-submission.ts:53–127`). The locks use parameterized `Prisma.sql`; the per-email key is `hashtextextended(email, 0)` and the submission-key lock uses a distinct namespaced key. The email is trimmed and lowercased by the Zod schema (`src/lib/contact/schema.ts:11–17`), so the existing three-per-email/15-minute check is normalized. The unique optional `submissionKey` plus same-key content comparison prevents a changed payload from silently reusing the prior result (`contact-submission.ts:63–96`).

The form retains its generated key until successful submission or input changes (`src/components/contactMe/ContactMe.jsx:64–110`). This covers ordinary same-page network retries; it is held in a React ref, so it is not persisted across reloads.

### Public API behavior and abuse controls

`handleContactPost()` preserves same-origin validation, JSON content type, a 24 KiB streaming body cap, honeypot handling, strict Zod validation, optional idempotency-key format checking, and rate-limit responses (`src/server/contact-api.ts:12–13`, `:32–71`, `:168–216`). Persistence failure returns a generic 503. Once persistence succeeds, notification errors are caught and the API returns 201. ContactMessage and outbox creation are atomic; notification begins only after `$transaction()` resolves.

## D. Security Assessment

### Authorization and owner-only access

- Admin pages call `requireAdmin()` before reading messages (`src/app/admin/messages/page.tsx:31–44`; detail page `src/app/admin/messages/[id]/page.tsx:19–25`).
- `getAdminAccess()` delegates to `resolveAdminAccess()` (`src/server/admin.ts:9–18`). The policy rejects absent/errored, expired, unverified, banned, malformed, or non-allowlisted sessions and requires exactly one configured email (`src/server/admin-policy.ts:12–20`, `:29–53`).
- Message APIs authorize before returning message content or summaries (`src/server/contact-message-api.ts:47–97`). Mutations check same origin and then authorize (`:99–136`). Telegram retry handler also checks same origin, authorization, JSON content type, and a strict body schema (`src/server/contact-notification-api.ts:15–42`). These are good owner-only controls in source.
- However, the retry route path issue (F-01) means the protected retry handler may be unreachable at the path the client uses.

### Secret and message handling

- Telegram configuration is read in a `server-only` module (`src/server/telegram-notifications.ts:1`, `:17–30`, `:184–209`). `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` have no `NEXT_PUBLIC_` names in `.env.example` (`.env.example:25–29`). API responses use an allowlisted summary shape and do not include credentials (`getContactNotificationSummary`, `telegram-notifications.ts:119–131`).
- Provider response bodies and raw exceptions are not logged. The contact API logs only a static notification failure string (`src/server/contact-api.ts:210–215`); retry API logs a static message (`src/server/contact-notification-api.ts:39–42`).
- Telegram Bot API requires the token in its endpoint path (`telegram-notifications.ts:64–72`). Application source does not log that URL, but any external outbound-request tracing that records full URLs could expose it. No such logging configuration was inspected or enabled by this source audit; production logging should redact the Bot API path.
- Message text is sent without `parse_mode`, so Telegram does not interpret visitor-provided HTML/Markdown (`telegram-notifications.ts:64–72`). The message preview removes ASCII control characters except line breaks/tabs and inserts sender name directly (`:141–157`); a name containing newlines can visually spoof subsequent labels. This is a message-integrity concern, not HTML execution. Consider flattening CR/LF in the sender name and clearly delimiting untrusted fields.
- Canonical inbox links use `NEXT_PUBLIC_SITE_URL`, not the incoming request host. Production requires HTTPS (`:197–209`). Both Telegram configuration values absent or malformed mark the outbox FAILED without preventing contact persistence (`:22–30`, `:193–195`).

## E. Schema, Migration, and Test Coverage

### Schema and migration

- `ContactMessage.submissionKey` is nullable and unique (`prisma/schema.prisma:231–250`). PostgreSQL permits multiple NULLs in the unique index, so existing messages can remain without keys.
- `ContactNotificationOutbox` includes the five expected states, attempt counters/timestamps, lease, accepted timestamp, Telegram message ID, and bounded safe error code field. It has one row per `(contactMessageId, eventType)`, indexes status/next attempt and message ID, and cascades on contact deletion (`schema.prisma:253–272`).
- The named migration creates both notification enums, the optional `submissionKey`, outbox table, indexes, unique constraint, and FK (`prisma/migrations/20261219030548_telegram_notification_outbox/migration.sql:7–48`). These definitions match the reviewed Prisma model at source level. This audit did not run Prisma migration status or query either database; the applied Development status is user-provided context, not independently confirmed.
- The schema has no separate retryability field or attempt-generation/fencing token; those omissions relate to F-02/F-05.

### Tests

The current single backend test file covers request validation and limits, honeypot, persistence rollback, duplicate key behavior, rate limiting, Telegram response classes, configuration, accepted-send persistence, ordinary concurrent claims, missing config, backoff, unknown-outcome confirmation, Admin API authorization/same-origin checks, and HTTP 201 after notification failure (`tests/backend.test.ts:88–687`).

Important gaps:

1. No test models an old `PROCESSING` worker returning after its lease expires and after a confirmed retry claims the row; the current concurrency test only proves two simultaneous claims against a non-expired mock row (`tests/backend.test.ts:567–584`).
2. No routing/build assertion verifies that the notification handler is emitted at the UI's URL; the directory spelling defect was not caught by handler-level tests.
3. No test covers deletion during a provider send and the ignored affected-row count.
4. No test verifies production configuration or real Production delivery; no such live test was attempted.

## F. Test Results

Commands actually executed:

- `npm test` — **passed**, 83 tests, 0 failures. Telegram sends use injected mock functions and database tests use fakes or initialize/disconnect a client without opening a connection. No real Telegram request or database mutation was performed.
- `npm run typecheck` — **passed** (`tsc --noEmit`).
- `npm run lint` — **passed** (`eslint .`).
- `git diff --check` — **passed** (no whitespace errors in tracked diff).

Not executed:

- Production build, browser tests, Neon status/queries, migration commands, Telegram send, Vercel configuration inspection, or Production deployment. These were unnecessary or prohibited for this read-only source audit.
- The repository has `package-lock.json` and the scripts were run with npm. No `pnpm-lock.yaml` was present in the inspected root.

## G. Production Readiness Checklist

### 1. Code changes required before Production

- Correct the retry route directory so Next.js maps the URL called by the UI (F-01).
- Add attempt fencing and test a stale worker racing an explicitly confirmed retry (F-02).
- Decide whether permanent errors should expose a retry action (F-05).
- Consider guarding deletion while delivery is PROCESSING or preserving notification audit history (F-07).
- Update stale Telegram setup documentation (F-03).

### 2. Manual Development verification still needed

The task context reports one successful synthetic Development delivery, but manual verification should also exercise: normal 201 submission; Telegram unavailable/config missing while message persists; definite 4xx/429/5xx; timeout/unknown outcome; owner-confirmed duplicate warning; due retry; concurrent retry; and Admin status visibility. Do not use Production credentials for these checks.

### 3. Production Neon migration prerequisites

- The task context says the Development migration is applied and schema is current. This audit did not connect to Neon and did not independently verify it.
- Before any Production migration, independently confirm the selected Production branch, migration history, and schema, then review the already-generated `20261219030548_telegram_notification_outbox` SQL against the intended Production baseline. Do not generate another migration for this feature merely because the setup document says it is missing.
- The package script `npm run db:migrate:deploy` invokes `prisma migrate deploy`; do not run it until Production target/environment and approval are explicitly confirmed.

### 4. Production Telegram Bot setup

- Create/configure the dedicated Production bot and private chat operationally; send `/start` to that bot and obtain its chat ID using the documented helper only in the intended environment.
- The task context says this is not yet complete. Do not reuse Development bot credentials for Production.

### 5. Vercel Production environment configuration

Configure server-side `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`, plus the canonical `NEXT_PUBLIC_SITE_URL`. The application also needs its existing `DATABASE_URL`; `DIRECT_URL` is optional to runtime env validation but is used by the Prisma CLI configuration for migrations. Keep Telegram secrets out of all `NEXT_PUBLIC_` variables. Confirm the values in Vercel without printing them. Changes to Vercel environment variables require a deployment for the running deployment to receive them.

### 6. Deployment and post-deployment verification

After resolving F-01/F-02 and reviewing the docs, deploy only after Production migration prerequisites are separately approved. Then verify an owner-only message detail/retry route, a synthetic Production submission only if explicitly approved, HTTP 201 independent of Telegram failure, safe outbox state transitions, and redaction of credentials in runtime/egress logs. No deployment or Production request was made during this audit.

## H. Final Recommendation

Do not proceed to Production preparation until the retry path is corrected and attempt ownership is fenced. The setup guide must also be reconciled with the supplied migration state before an operator follows it. The source otherwise shows good foundations: atomic message/outbox persistence, parameterized rate-limit/idempotency locks, strict form controls, post-commit delivery, generic visitor errors, safe provider error codes, explicit ambiguity confirmation, and existing single-owner authorization.

The biggest remaining uncertainty is deployment-specific: Production database migration state, Production bot credentials/chat ID, Vercel variable values, and outbound URL logging policy were not inspected. The Development success statement is user-supplied and cannot establish these facts.

## Phase 4B implementation follow-up — 2026-12-19

This section records the code follow-up to the original read-only audit; the findings above describe the pre-fix state.

- **F-01 addressed in source:** The handler now resides at `src/app/api/admin/messages/[id]/notification/route.ts`, matching the URL requested by `TelegramNotificationActions`. A test verifies the App Router filesystem location, `POST` export, and client URL. In the restricted workspace, Next.js's TypeScript child process returned empty output; running the build outside that process-spawn restriction succeeded. `.next/server/app-paths-manifest.json` contains the notification route and the existing Admin message list, summary, and detail routes.
- **F-02 addressed without schema change:** The existing bounded, monotonic `attemptCount` is the claim generation. Success, definite-failure, and ambiguous-outcome final writes all require the claimed generation and `PROCESSING` status, then use affected-row counts. A stale worker that loses ownership returns the current status and cannot alter a later lease. Tests cover delayed success and failure after a confirmed newer attempt, plus concurrent confirmed retries.
- **F-03 addressed in `TELEGRAM_NOTIFICATION_SETUP.md`:** Documentation records the Development migration state as owner-supplied/verified, directs against regenerating or reapplying it in Development, and separates the unverified Production migration prerequisites.
- **F-05 improved without schema change:** Only known transient codes use ordinary bounded retry. Permanent/configuration failures require explicit owner confirmation; the server also checks that Telegram and canonical site URL configuration is currently present and correctly formatted. It cannot prove the token or chat is valid without a real provider request. Unknown failure codes fail closed.
- **Migration requirement:** None. No Prisma schema or migration files were changed, and no migration command was run.
- **Checks:** `npm test` passed (89 tests); `npm run typecheck`, `npm run lint`, and `git diff --check` passed. The production build passed outside the workspace process-spawn restriction and generated the route manifest. No browser, database, Telegram, Vercel, or Production verification was performed.
- **Remaining guarantee limit:** Attempt fencing protects the database state, not Telegram's external side effect. An old request may already have been accepted before its lease expired; an explicitly confirmed retry can still produce a duplicate. Exactly-once external delivery is not claimed.
