import "server-only";

import { contactSubmissionSchema, type ContactSubmission } from "@/lib/contact/schema";
import { isSameOriginMutation } from "@/server/request-security";
import { submitContactMessage, type ContactSubmissionResult } from "@/server/contact-submission";

const MAX_CONTACT_BODY_BYTES = 24 * 1024;
const FIELD_ERROR_KEYS = new Set(["name", "email", "inquiryType", "message"]);

type ContactApiDependencies = {
  isSameOrigin: (request: Request) => boolean;
  submit: (input: ContactSubmission) => Promise<ContactSubmissionResult>;
};

const defaultDependencies: ContactApiDependencies = {
  isSameOrigin: isSameOriginMutation,
  submit: submitContactMessage,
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
  try {
    const result = await dependencies.submit(submission);
    if (result.status === "rate-limited") {
      return json({ error: "Too many messages were sent from this email address. Please try again later." }, 429);
    }
    return json({ success: true, message: "Thanks for reaching out. Your message has been received." }, 201);
  } catch {
    return json({ error: "We couldn't send your message right now. Please try again later." }, 503);
  }
}
