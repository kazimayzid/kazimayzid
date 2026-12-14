import { auth } from "@/lib/auth/server";
import { canRequestInitialPassword, getAdminAuthOrigin, getAllowlistedAdminEmail, getInitialOwnerSetupBlockReason, isSameOriginRequest, readInitialOwnerState } from "@/server/initial-owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let lastRequestAt = 0;
const resendCooldownMs = 60_000;

function safeDiagnosticFields(error: unknown): { errorName?: string; errorCode?: string; httpStatus?: number } {
  if (typeof error !== "object" || error === null) return {};
  const candidate = error as { name?: unknown; code?: unknown; status?: unknown; statusCode?: unknown };
  const errorName = typeof candidate.name === "string" && /^[A-Za-z][A-Za-z0-9]*$/.test(candidate.name)
    ? candidate.name
    : undefined;
  const rawCode = candidate.code;
  const errorCode = typeof rawCode === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(rawCode)
    ? rawCode
    : undefined;
  const rawStatus = typeof candidate.status === "number" ? candidate.status : candidate.statusCode;
  const httpStatus = typeof rawStatus === "number" && Number.isInteger(rawStatus) && rawStatus >= 100 && rawStatus <= 599
    ? rawStatus
    : undefined;
  return { errorName, errorCode, httpStatus };
}

function logSetupFailure(stage: string, details: Record<string, string | number | undefined>): void {
  console.error(JSON.stringify({ event: "admin_initial_password_setup_failed", stage, ...details }));
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const gateBlockReason = getInitialOwnerSetupBlockReason();
  if (gateBlockReason) {
    logSetupFailure("environment_gate", { reason: gateBlockReason });
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }
  const email = getAllowlistedAdminEmail();
  if (!email) {
    logSetupFailure("owner_configuration", { reason: "allowlist_not_single_valid_email" });
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }

  let owner: Awaited<ReturnType<typeof readInitialOwnerState>>;
  try {
    owner = await readInitialOwnerState(email);
  } catch (error) {
    logSetupFailure("owner_state_lookup", safeDiagnosticFields(error));
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }
  if (!owner) return Response.json({ error: "Initial password setup is unavailable." }, { status: 404 });
  if (!canRequestInitialPassword(owner)) return Response.json({ error: "Initial password setup is unavailable for this account." }, { status: 409 });
  if (Date.now() - lastRequestAt < resendCooldownMs) {
    return Response.json({ error: "Please wait before requesting another setup link." }, { status: 429 });
  }

  const configuredOrigin = getAdminAuthOrigin(request.url);
  if (!configuredOrigin) {
    logSetupFailure("canonical_origin", { reason: "missing_invalid_or_mismatched_origin" });
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }

  lastRequestAt = Date.now();
  try {
    const result = await auth.requestPasswordReset({
      email,
      redirectTo: new URL("/admin/reset-password", configuredOrigin).toString(),
    });
    if (result.error) {
      logSetupFailure("password_reset_provider", safeDiagnosticFields(result.error));
      return Response.json({ error: "The setup email could not be sent. Try again later." }, { status: 502 });
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logSetupFailure("password_reset_provider", safeDiagnosticFields(error));
    return Response.json({ error: "The setup email could not be sent. Try again later." }, { status: 502 });
  }
}
