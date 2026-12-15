# Contact Form Diagnostic Audit

**Project:** `mayzid`  
**Scope:** Read-only source, test, and synthetic schema audit. No application, API, database, or test files were changed for this audit.

## A. Executive Summary

The form's generic validation message is set only when the client-side `contactSubmissionSchema.safeParse()` returns failure. That branch returns before `fetch`, so it explains why no `/api/contact` request appears. The exact first stop is `src/components/contactMe/ContactMe.jsx:70-75`.

The supplied screenshot-like payload passes the schema in an isolated local check. The repository does not contain the actual browser DOM values or the Zod issue paths from the failing attempt, so the particular invalid field cannot be identified from the supplied evidence. The hidden `website` honeypot is one possible cause: a non-empty value fails validation and its issue is intentionally omitted from visible field errors. This is a confirmed code path, not confirmation that Chrome populated the honeypot in the reported session.

## B. Complete Submission Flow

1. **Render:** `src/app/page.tsx:19-40` renders `ContactMe` on the homepage. The form is in the client component `src/components/contactMe/ContactMe.jsx:30-40, 160-192`.
2. **Read current inputs:** Inputs are uncontrolled: they do not have React `value` state. Both field validation and submit read the current DOM through `new FormData(form)` (`ContactMe.jsx:42-47, 67-70`). The payload keys are `name`, `email`, `inquiryType`, and `message`; `website` is explicitly read from `honeypotRef` and added at lines 46 and 69.
3. **Field validation:** `onChange` and `onBlur` call `validateField` (`ContactMe.jsx:42-61, 111-116`). The schema result updates the corresponding visible field error. When the whole payload is valid, errors clear and the generic validation status is cleared (`ContactMe.jsx:50-60`).
4. **Submit and duplicate guard:** The form uses `onSubmit={handleSubmit}` and `noValidate` (`ContactMe.jsx:162`). The handler prevents navigation and exits only if another submission is active or the form ref is absent (`ContactMe.jsx:63-65`). It then constructs a fresh payload from the DOM and honeypot ref.
5. **Frontend schema gate:** If `safeParse` fails, visible errors are mapped, the generic message is set, and the function returns (`ContactMe.jsx:70-75`). This happens before loading state and before the API call. If parsing succeeds, Zod’s normalized `result.data` is sent in one `POST /api/contact` request (`ContactMe.jsx:78-87`).
6. **API route and request checks:** `src/app/api/contact/route.ts:3-7` uses the Node runtime and passes POST requests to `handleContactPost`. The handler checks method and same origin, content type, JSON/body size, honeypot, and schema (`src/server/contact-api.ts:81-102`).
7. **Persistence:** On valid input, `handleContactPost` calls `submitContactMessage`. That service uses the Prisma client from `src/server/db.ts:11-24`, then a transaction, per-email advisory lock, recent-submission count, and `contactMessage.create()` (`src/server/contact-submission.ts:14-39`).
8. **Response:** Successful persistence returns HTTP 201 (`contact-api.ts:104-111`). The client resets only for status 201 plus `success: true`; other responses show their server error, and network exceptions show a separate reachability message (`ContactMe.jsx:88-107`). The duplicate ref is cleared in `finally`.

## C. Confirmed Findings

### 1. Exact pre-request stop

- **Evidence:** `ContactMe.jsx:70-75` returns when `contactSubmissionSchema.safeParse(values)` fails. The only contact `fetch` is later at lines 83-87.
- **Effect:** A local validation failure produces no Network entry by design. This is the only code path that sets the exact text “Please correct the highlighted fields and try again.” (`ContactMe.jsx:71-75`).
- **Confidence:** Confirmed from source.

### 2. Visible field names and enum values align

- The DOM names are `name`, `email`, `inquiryType`, and `message` (`ContactMe.jsx:168,173,178,186`). They match the Zod object keys (`src/lib/contact/schema.ts:11-17`) and the API persistence destructuring (`contact-api.ts:104-105`).
- Select option values are the enum constants from `contactInquiryTypes`, while display labels come from `inquiryLabels` (`ContactMe.jsx:11-17,178-180`). The Prisma enum has those same five values (`prisma/schema.prisma:43-50`).
- Email is trimmed, limited to 254 characters, validated by Zod’s email check, and lowercased (`schema.ts:13`). The message is trimmed before its 20–5000 character bounds are applied (`schema.ts:15`).
- **Confidence:** Confirmed from source and schema test.

### 3. Synthetic payload passes independently

The requested synthetic payload passed `contactSubmissionSchema.safeParse()`. The resulting email normalization was checked without printing any database or user data. Separate invalid probes produced issue paths/codes for invalid email (`email` / `invalid_format`), an enum display label (`inquiryType` / `invalid_value`), a too-short trimmed message (`message` / `too_small`), and a non-empty honeypot (`website` / `too_big`). No request was sent.

This proves the schema accepts the specified shape. It does not prove that the browser’s DOM produced the same payload during the reported failure.

### 4. Honeypot contract and generic error

- The hidden input is unnamed, off-screen, and read using `honeypotRef` (`ContactMe.jsx:32,163-165`). Its value is added as `values.website` before client parsing (`ContactMe.jsx:45-47,68-70`).
- The schema requires that value to be empty (`schema.ts:16`). The server independently rejects a non-empty `website` before schema parsing or persistence (`contact-api.ts:95-97`).
- `getValidationErrors` deliberately omits the `website` issue (`ContactMe.jsx:20-27`). Thus a non-empty honeypot can show the generic validation message without any visible field error.
- **Confidence:** Confirmed behavior; whether Chrome filled it in the reported session is unconfirmed.

### 5. React state and stale errors do not block a valid submission

The visible field values are read from the live DOM at submit time; there is no controlled React value state to become stale. `fieldErrors`, `submissionState`, and `statusMessage` do not gate the handler. The submit button is disabled only while `submissionState === "submitting"` (`ContactMe.jsx:189`). A stale generic validation message is cleared when the whole current payload validates (`ContactMe.jsx:57-60`); even before that, a valid submit enters the request path and replaces it with the sending status.

The honeypot ref’s null fallback is the empty string. The form has no other named hidden field; the honeypot is intentionally unnamed, so no accidental extra key is added by `FormData`. `.strict()` therefore does not reject an unexpected named honeypot property from this markup.

## D. Potential Findings Requiring Browser Evidence

The exact values read by `FormData` and `honeypotRef` during the failed attempt are not recorded by source or existing tests. Any of these actual DOM conditions would make the client parse fail:

- Name is shorter than 2 characters after trimming or longer than 100.
- Email is malformed after trimming or exceeds 254 characters.
- Select value is empty or is a display label rather than one of the enum values.
- Message is shorter than 20 characters after trimming or longer than 5000.
- The honeypot ref contains any text.
- The payload contains an unexpected key from a browser extension or a different deployed markup version; `.strict()` rejects unknown keys.

The supplied visible example describes a valid message and email, but does not establish exact DOM values, post-trim lengths, the select’s current `.value`, honeypot value, or which deployed JavaScript bundle is running.

## E. Exact Failure Point

The reported no-network path stops at `contactSubmissionSchema.safeParse(values)` in `src/components/contactMe/ContactMe.jsx:70`, with the early return at lines 71-75. The generic message can only be set there. The handler does not reach `fetch` at line 83.

The specific failed Zod issue is not available in repository logs. Existing UI code suppresses the honeypot issue from visible field errors, but other invalid fields would ordinarily get a field-level message from `getValidationErrors`.

## F. Root Cause Classification

**Confirmed control-flow root cause:** frontend schema rejection occurs before API dispatch.

**Exact invalid value/root cause for the reported browser attempt:** not determinable from code and supplied screenshot text alone. The synthetic payload passes. Naming the honeypot, email, select, or message as the actual failing field would be a guess without the browser’s Zod issue paths or safe field metadata.

There is no evidence that Prisma, Neon, same-origin validation, or the API caused the observed no-request symptom: those stages are not reached when the local schema rejects.

## G. File-by-File Evidence

| File | Evidence |
|---|---|
| `src/app/page.tsx` | Home page mounts `ContactMe` at lines 19-40. |
| `src/components/contactMe/ContactMe.jsx` | DOM/ref payload construction at 42-47 and 67-70; generic validation early return at 71-75; fetch at 82-87; visible field names/options at 162-190. |
| `src/lib/contact/schema.ts` | Field keys and normalization at 11-17; inquiry enum at 3-9. |
| `src/server/contact-api.ts` | Origin/content/body validation at 81-93; honeypot check at 95-97; API Zod validation and persistence dispatch at 99-111. |
| `src/app/api/contact/route.ts` | Node runtime and POST delegation at 3-7. |
| `src/server/contact-submission.ts` | Rate limit and transactional Prisma create at 14-39. |
| `src/server/db.ts` | Lazy PrismaNeon client using server `DATABASE_URL` at 11-24. |
| `src/server/request-security.ts` | Same-origin checks at 1-24. |
| `src/data/public-contact.ts` | Supplies optional email/phone/social links; it does not participate in form validation or submission. |
| `src/index.css` | Contact layout and hidden honeypot positioning at 213-247; decorative background layers use `pointer-events: none` at 115-120. No form-covering pointer-events rule was found in the inspected Contact styles. |
| `tests/backend.test.ts` | Schema/API/persistence tests at 52-190; Contact component test at 192-223 reads source text but does not mount React or construct browser `FormData`. |

## H. Test Coverage Gaps

Existing tests prove schema behavior, API policy, persistence logic with a mocked Prisma transaction, and source-level expectations. They do not mount `ContactMe`, dispatch a submit event, populate the real DOM, simulate Chrome autofill, compare the live form values with the parsed payload, or count actual `fetch` calls from the component. The schema test uses a separate object, so it cannot detect a mismatch between that object and the browser’s current DOM values.

## I. Recommended Fix / Diagnostic Step (Not Implemented)

At the first safe local reproduction, pause at the `safeParse` result on `ContactMe.jsx:70` and inspect only sanitized metadata: issue `path` and `code`, visible input lengths after trimming, the selected enum value, whether `website` is empty, and whether the object has unexpected keys. Do not log names, email addresses, message text, or the honeypot contents. This distinguishes a real field validation issue from a markup/deployment mismatch without weakening validation or honeypot protection.

If the browser payload matches the synthetic values and has an empty honeypot but the deployed handler still rejects, compare the loaded JavaScript build/version and actual DOM names with this checkout before changing validation.

## J. Verification Plan

1. Run the app from an environment that can bind to localhost and use synthetic values only.
2. Inspect the live form’s input names and select value, and inspect trimmed lengths/empty flags without printing entered values.
3. Break at the `safeParse` return and capture only Zod issue paths/codes. Confirm whether execution reaches `fetch`.
4. If it reaches fetch, observe one same-origin POST and its status; do not use Production for submission tests.
5. For a safe persistence test, use only a positively confirmed Development environment and a clearly synthetic message, then follow the project’s data-cleanup policy.

Browser diagnostics were attempted with `npm run dev -- --hostname 127.0.0.1`, but the local server failed to bind: `listen EPERM: operation not permitted 127.0.0.1:3000`. No browser form or Network-panel verification was possible. Existing `npm test` passed: 63 tests, 0 failures. The standalone synthetic schema probe accepted the supplied payload and reported expected invalid issue paths for negative cases. No request, database connection, or database write was made.
