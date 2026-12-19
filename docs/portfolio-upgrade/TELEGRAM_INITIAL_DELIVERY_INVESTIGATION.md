# Phase 4D — Initial Telegram Delivery Investigation

**Scope:** Read-only code investigation. No source, tests, schema, environment, database, Telegram, or deployment changes were made. Existing worktree changes were preserved.

## Conclusion

The reported `OUTCOME_UNKNOWN` is **not enough evidence to identify one root cause**. In the inspected implementation, `TELEGRAM_NETWORK_OUTCOME_UNKNOWN` can arise from at least two distinct paths: a rejected/aborted `fetch()` during the Telegram call, or stale-lease recovery after a notification remains `PROCESSING` past its 20-second lease. A failure to persist the post-send result can leave that lease behind and later produce the same stale-lease outcome. The code stores no network-stage diagnostics that distinguish those cases.

There is no code-level difference in the Telegram configuration, Bot API endpoint, payload, timeout, or sender used by the automatic attempt and Admin retry. The Admin retry changes the outbox state to `PENDING` after explicit duplicate-risk confirmation, then calls the same processing function. It also runs as a later HTTP request. This narrows the investigation to runtime timing/network behavior or persisted state transitions, but does not prove which one.

No timeout increase or source fix is justified by the current evidence. The next useful evidence is a sanitized timeline for a single affected outbox row plus structured server diagnostics for the fetch and outbox-finalization stages. Database records were not queried: the repository did not provide a branch identity check that independently proves the connection selected for this session is Development. This avoids risking an unintended Production read.

## Initial public submission path

1. `src/app/api/contact/route.ts:3-7` declares the Node runtime and delegates `POST /api/contact` to `handleContactPost`.
2. `src/server/contact-api.ts:21-25` wires the default `submitContactMessage` persistence function and `processContactNotification` notifier.
3. `src/server/contact-api.ts:197-203` awaits persistence. The ContactMessage and its outbox row are created in one transaction in `src/server/contact-submission.ts:53-127`.
4. After that transaction returns, `src/server/contact-api.ts:210-216` awaits notification processing and only then returns HTTP 201. If notification processing throws, the API logs only the static `contact_notification_processing_failed` string and still returns 201.
5. `src/server/telegram-notifications.ts:191-263` validates environment/configuration, claims the outbox row in a short transaction, sets it to `PROCESSING`, increments `attemptCount`, and establishes a 20-second lease. It fetches the contact data and commits the claim before sending.
6. `src/server/telegram-notifications.ts:272-316` calls Telegram after the claim transaction and persists accepted, unknown, or failed results with attempt-count fencing.

The caller does not treat a returned `FAILED` or `OUTCOME_UNKNOWN` status as a thrown exception; it ignores the returned status and responds 201. A thrown error is also caught with a generic static log. Consequently, a successful Contact API response confirms contact persistence, not Telegram delivery.

## Admin retry path

1. `src/app/api/admin/messages/[id]/notification/route.ts:3-10` delegates the Admin POST to the notification handlers.
2. `src/server/contact-notification-routes.ts:9-22` wires owner authorization, same-origin checking, `retryContactNotification`, and summary retrieval. It supplies no alternate Telegram environment or sender.
3. `src/server/contact-notification-api.ts:24-46` enforces same-origin and Admin authorization, validates the confirmation body, awaits retry, then reads and returns the updated summary.
4. `src/server/telegram-notifications.ts:334-381` requires explicit `confirmPossibleDuplicate` for an `OUTCOME_UNKNOWN` row, changes that row to `PENDING`, and calls `processContactNotification` for the same outbox row.

## Path comparison

| Behavior | Initial public attempt | Admin retry |
| --- | --- | --- |
| Processing function | `processContactNotification` via default `notify` | `retryContactNotification` then `processContactNotification` |
| Runtime environment | Defaults to `process.env` | Defaults to `process.env`; route only passes the configuration-corrected confirmation |
| Database client | `getDb()` default | `getDb()` default |
| Telegram sender | `sendTelegramMessage` default | `sendTelegramMessage` default |
| Endpoint | `https://api.telegram.org/bot${token}/sendMessage` | Same |
| HTTP method/content | POST JSON `{ chat_id, text }`, no `parse_mode` | Same |
| Timeout / signal | 8 seconds; fresh internal `AbortController` | Same |
| Call lifecycle | Awaited before public 201 response | Awaited before Admin response and summary read |
| Extra state step | Claims newly persisted `PENDING` row | Explicitly releases unknown row to `PENDING`, then claims it and increments attempts |

The Contact form fetch in `src/components/contactMe/ContactMe.jsx:83-89` and the Admin fetch in `src/components/admin/messages/TelegramNotificationActions.tsx:28-43` both omit a caller-provided `AbortSignal`. The server does not pass the incoming `Request` or its signal into `sendTelegramMessage`. There is no source-level evidence that generating the Contact API response aborts the Telegram request: the handler waits for notification processing first. Both route handlers use the Node runtime.

## Timeout, network, and state analysis

- The 8-second timer in `src/server/telegram-notifications.ts:62-73` aborts the fetch. Any exception thrown by the fetch is caught at lines 97-100 and mapped to `TELEGRAM_NETWORK_OUTCOME_UNKNOWN`. That catch does not distinguish DNS, TCP, TLS, timeout/AbortError, or other fetch failures.
- A transport failure is correctly ambiguous: Telegram may have accepted the POST before the response was lost. The catch deliberately does not claim a definite failure.
- For a 2xx response, invalid JSON or a missing/non-boolean `ok` yields `TELEGRAM_RESPONSE_UNCONFIRMED` at lines 75-78. An `ok: true` response without a valid positive integer `message_id` yields the same code at lines 92-95. These cases do **not** produce the reported network error code.
- A non-2xx response is mapped to a safe provider code (for example rate limit, provider unavailable, or request rejected) at lines 79-90; malformed content does not turn a known non-2xx status into the network error code.
- Independently, stale-lease recovery writes `OUTCOME_UNKNOWN` and the same `TELEGRAM_NETWORK_OUTCOME_UNKNOWN` code when it sees an expired `PROCESSING` lease at lines 226-236. It does not send again in that invocation.
- Another plausible path is a post-send database failure: after the claim commits and Telegram is called, an exception while persisting the result in lines 278-316 bubbles to `handleContactPost`, which swallows it. The row can remain `PROCESSING`; after the 20-second lease expires, a later processor call converts it to the same stale unknown state. This is a code-supported possibility, not a confirmed event.
- Attempt-count fencing prevents an old processing attempt from overwriting a newer attempt (`src/server/telegram-notifications.ts:278-316`). It protects state correctness but cannot establish whether Telegram received a request whose response or local finalization was lost.
- Since the configured timeout (8 seconds) is shorter than the lease (20 seconds), an ordinary fetch timeout should normally return an unknown result and clear the lease before a stale-lease transition. A stale transition suggests another invocation after lease expiry, a process/DB stall, or a failed finalization; the observed error code alone does not tell which.

## Development database record observations

No database query was run. The prompt states that local Development connectivity and the environment values have already been checked, but this investigation could not independently establish the active connection's Neon branch without resolving the configured endpoint to a branch. The connection is selected from `DATABASE_URL` in `src/server/db.ts:11-14`; `NEON_BRANCH` metadata alone is not used there to enforce branch selection. Therefore no outbox timestamps, attempts, `acceptedAt`, Telegram message ID, or same-row retry behavior are independently confirmed here.

For a safely targeted Development-only read, first verify the effective `DATABASE_URL` endpoint maps to the Development branch without displaying the URL, then select only the outbox status/attempt/timestamp/error-code fields and a boolean for message-ID presence, joined by the synthetic test message ID if known. Do not select message content or visitor identity. Compare `lastAttemptAt`, `updatedAt`, `leaseUntil`, `acceptedAt`, `attemptCount`, `lastErrorCode`, and whether the Admin retry updated the same outbox row. A later `updatedAt` than `lastAttemptAt` with an expired lease can support stale recovery, but would still need correlated runtime evidence to identify the original failure.

## Existing tests and coverage gaps

Tests inspected in `tests/backend.test.ts` include:

- `447-480`: sender request shape, success, provider HTTP classifications, malformed 2xx response, and simulated abort/network failure.
- `559-583`: generic processing claims, sends, and records success.
- `585-602`: concurrent claim prevents two sends.
- `604-710`: stale attempt fencing for late results.
- `809-831`: ambiguous retry confirmation and stale-lease behavior.
- `833-850`: Contact API returns 201 when injected notification processing throws and logs no sensitive details.
- `852+`: Admin retry route authorization and explicit confirmation.

These tests cover the sender and processor separately, but do not exercise the real `POST /api/contact` default wiring through persistence, the actual processor, and outbox finalization as one integration path. They also do not simulate a Telegram-accepted send followed by a database-finalization failure and later stale transition, nor assert diagnostic stage/timing data because no such diagnostics exist. Admin retry tests establish retry protections, not why the earlier automatic delivery became unknown.

Recommended focused mock tests (for a later implementation phase):

1. Public initial path sends once and persists `SENT` after an accepted response.
2. Public path records the distinct network timeout, non-2xx, and malformed-2xx outcomes.
3. A finalization database error after an accepted response leaves recoverable state and is not falsely reported as confirmed delivery.
4. Expired lease recovery is distinguishable from sender-returned unknown in stored diagnostics.
5. Admin retry operates on the same outbox row, sends only after explicit duplicate-risk confirmation, and preserves attempt fencing.
6. A later confirmed retry after unknown succeeds without weakening no-auto-resend behavior.

## Safe diagnostic plan

For a separately approved instrumentation change, emit structured redacted events with a correlation identifier for the outbox attempt, a stable stage (`claim`, `fetch`, `response_headers`, `response_body`, `finalize`, `stale_lease`), outcome category, elapsed milliseconds, HTTP status when received, and a safe exception class/code. Record that the internal abort timer fired separately from other fetch rejection. Record whether finalization updated one row or encountered a database error. Do not log the Bot URL, token, chat ID, visitor details/message, raw response body, raw exception message/object, or complete request payload. Keep public API responses generic.

Correlate those events with Vercel/local request timestamps and Telegram's observed delivery for one synthetic Development submission. This separates transport timeout, other network failure, malformed response, stale lease, and DB-finalization failure without sending additional messages during this audit.

## Recommended next step and fix assessment

The smallest safe next step is **diagnostic evidence collection**, not a code-path rewrite: first obtain redacted Development outbox timestamps for one affected row after branch verification; then, if those fields cannot distinguish the source, add the stage/timing diagnostics above in a separately approved change and reproduce with a synthetic Development-only submission. Keep explicit duplicate-risk confirmation, attempt fencing, and the existing timeout until evidence shows a specific defect.

**No confirmed code change, timeout adjustment, or runtime configuration change is currently warranted.** Both paths share the sender implementation, and the local record timeline plus transport/finalization diagnostics needed to establish a cause were unavailable. The user-reported fact that an Admin retry succeeds proves that a later invocation can send under the then-current configuration; it does not prove what happened during the initial request.
