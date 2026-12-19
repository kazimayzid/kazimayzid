import "server-only";

import { contactSubmissionSchema, type ContactSubmission } from "@/lib/contact/schema";
import { isSameOriginMutation } from "@/server/request-security";
import {
  ContactPersistenceFailure,
  submitContactMessage,
  type ContactSubmissionResult,
} from "@/server/contact-submission";
import { processContactNotification } from "@/server/telegram-notifications";

const MAX_CONTACT_BODY_BYTES = 24 * 1024;
const FIELD_ERROR_KEYS = new Set(["name", "email", "inquiryType", "message"]);

type ContactApiDependencies = {
  isSameOrigin: (request: Request) => boolean;
  submit: (input: ContactSubmission, submissionKey?: string) => Promise<ContactSubmissionResult>;
  notify?: (notificationId: string) => Promise<unknown>;
};

const defaultDependencies: ContactApiDependencies = {
  isSameOrigin: isSameOriginMutation,
  submit: (input, submissionKey) => submitContactMessage(input, undefined, undefined, submissionKey),
  notify: processContactNotification,
};

type BodyReadResult =
  | { status: "ok"; value: unknown }
  | { status: "invalid" }
  | { status: "too-large" };

async function readJsonBody(request: Request): Promise<BodyReadResult> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) return { status: "invalid" };
    if (Number(declaredLength) > MAX_CONTACT_BODY_BYTES) return { status: "too-large" };
  }

  if (!request.body) return { status: "invalid" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalLength += value.byteLength;
      if (totalLength > MAX_CONTACT_BODY_BYTES) {
        await reader.cancel();
        return { status: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { status: "invalid" };
  }

  const bytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { status: "ok", value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
  } catch {
    return { status: "invalid" };
  }
}

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && FIELD_ERROR_KEYS.has(field) && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function json(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const safeDatabaseMessages: Record<string, string> = {
  P1001: "The database server could not be reached.",
  P1002: "The database connection timed out.",
  P1003: "The configured database was not found.",
  P2021: "A required database table was not found.",
  P2022: "A required database column was not found.",
  "08001": "The database connection could not be established.",
  "08006": "The database connection was lost.",
  "28P01": "The database rejected authentication.",
  "42501": "The database role lacks required permission.",
  "42P01": "A required database table was not found.",
  "42703": "A required database column was not found.",
  UnsupportedNativeDataType: "The database adapter could not decode a result type returned by the query.",
};

function errorChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  const pending = [error];
  const seen = new Set<unknown>();
  while (pending.length > 0 && chain.length < 8) {
    const current = pending.shift();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    chain.push(current);
    if ("cause" in current) pending.push(current.cause);
    if ("originalError" in current) pending.push(current.originalError);
    if ("meta" in current && current.meta && typeof current.meta === "object" && "driverAdapterError" in current.meta) {
      pending.push(current.meta.driverAdapterError);
    }
    if ("driverAdapterError" in current) pending.push(current.driverAdapterError);
  }
  return chain;
}

function readErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("code" in error)) return undefined;
  const code = error.code;
  return typeof code === "string" && /^[A-Z0-9]{5}$/.test(code) ? code : undefined;
}

function readPostgresCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidates = ["originalCode", "code"] as const;
  for (const key of candidates) {
    const code = key in error ? error[key] : undefined;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code) && !/^P\d{4}$/.test(code)) return code;
  }
  return undefined;
}

function logContactPersistenceFailure(error: unknown) {
  const persistenceFailure = error instanceof ContactPersistenceFailure ? error : undefined;
  const chain = errorChain(persistenceFailure?.originalError ?? error);
  const top = chain[0];
  const errorName = top && typeof top === "object" && "name" in top && typeof top.name === "string"
    ? top.name.replace(/[^A-Za-z0-9_.]/g, "").slice(0, 80) || "Error"
    : "Error";
  const codes = chain.map(readErrorCode).filter((code): code is string => Boolean(code));
  const prismaCode = codes.find((code) => /^P\d{4}$/.test(code));
  const postgresCode = chain.map(readPostgresCode).find((code): code is string => Boolean(code));
  const driverErrorKind = chain.reduce<string | undefined>((kind, item) => {
    if (kind || !item || typeof item !== "object" || !("kind" in item) || typeof item.kind !== "string") return kind;
    return item.kind;
  }, undefined);
  const safeMessage = (driverErrorKind && safeDatabaseMessages[driverErrorKind])
    || (prismaCode && safeDatabaseMessages[prismaCode])
    || (postgresCode && safeDatabaseMessages[postgresCode])
    || "Underlying error message omitted for privacy.";

  console.error(JSON.stringify({
    event: "contact_submission_failed",
    stage: persistenceFailure?.stage ?? "persistence",
    errorName,
    ...(prismaCode ? { prismaCode } : {}),
    ...(postgresCode ? { postgresCode } : {}),
    ...(typeof driverErrorKind === "string" && /^[A-Za-z][A-Za-z0-9]{0,79}$/.test(driverErrorKind) ? { driverErrorKind } : {}),
    safeMessage,
  }));
}

export async function handleContactPost(
  request: Request,
  dependencies: ContactApiDependencies = defaultDependencies,
): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!dependencies.isSameOrigin(request)) return json({ error: "Request rejected." }, 403);

  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "Send the form as JSON." }, 415);

  const body = await readJsonBody(request);
  if (body.status === "too-large") return json({ error: "The message is too large. Please shorten it and try again." }, 413);
  if (body.status === "invalid") return json({ error: "Please check the form and try again." }, 400);

  if (body.value && typeof body.value === "object" && "website" in body.value && body.value.website !== "") {
    return json({ error: "Unable to process this submission. Please check the form and try again." }, 400);
  }

  const parsed = contactSubmissionSchema.safeParse(body.value);
  if (!parsed.success) {
    return json({ error: "Please check the form fields.", fieldErrors: getFieldErrors(parsed.error) }, 400);
  }

  const { name, email, inquiryType, message } = parsed.data;
  const submission = { name, email, inquiryType, message };
  const submissionKey = request.headers.get("idempotency-key")?.trim();
  if (submissionKey && !/^[A-Za-z0-9_-]{16,100}$/.test(submissionKey)) {
    return json({ error: "This submission could not be processed. Please try again." }, 400);
  }
  let result: ContactSubmissionResult;
  try {
    result = await dependencies.submit(submission, submissionKey || undefined);
  } catch (error) {
    if (process.env.NODE_ENV === "development") logContactPersistenceFailure(error);
    return json({ error: "We couldn't send your message right now. Please try again later." }, 503);
  }
  if (result.status === "rate-limited") {
    return json({ error: "Too many messages were sent from this email address. Please try again later." }, 429);
  }
  if (result.status === "idempotency-conflict") {
    return json({ error: "This submission key was already used for different form content. Please submit again." }, 409);
  }
  try {
    await dependencies.notify?.(result.notificationId);
  } catch {
    // The contact and outbox are already durable. Never turn notification trouble into visitor-facing failure.
    console.error("contact_notification_processing_failed");
  }
  return json({ success: true, message: "Thanks for reaching out. Your message has been received." }, 201);
}
