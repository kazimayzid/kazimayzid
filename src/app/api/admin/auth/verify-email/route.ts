import { auth } from "@/lib/auth/server";
import { getInitialOwnerEmail, isSameOriginRequest, readInitialOwnerState } from "@/server/initial-owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let lastCodeSentAt = 0;
const resendCooldownMs = 60_000;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const email = getInitialOwnerEmail();
  if (!email) return Response.json({ error: "Email verification is unavailable." }, { status: 503 });

  let owner: Awaited<ReturnType<typeof readInitialOwnerState>>;
  try {
    owner = await readInitialOwnerState(email);
  } catch {
    return Response.json({ error: "Email verification is unavailable." }, { status: 503 });
  }
  if (!owner) return Response.json({ error: "Email verification is unavailable." }, { status: 404 });
  if (owner.verified) return Response.json({ ok: true, verified: true });

  let body: { action?: unknown; otp?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Verification request is invalid." }, { status: 400 });
  }

  try {
    if (body.action === "send") {
      if (Date.now() - lastCodeSentAt < resendCooldownMs) {
        return Response.json({ error: "Please wait before requesting another verification code." }, { status: 429 });
      }
      lastCodeSentAt = Date.now();
      const result = await auth.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      if (result.error) return Response.json({ error: "A verification code could not be sent. Try again later." }, { status: 502 });
      return Response.json({ ok: true, verified: false }, { headers: { "Cache-Control": "no-store" } });
    }
    if (body.action === "verify" && typeof body.otp === "string" && /^\d{6}$/.test(body.otp)) {
      const result = await auth.emailOtp.verifyEmail({ email, otp: body.otp });
      if (result.error) return Response.json({ error: "The verification code is invalid or expired." }, { status: 400 });
      return Response.json({ ok: true, verified: true }, { headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({ error: "Verification request is invalid." }, { status: 400 });
  } catch {
    return Response.json({ error: "Email verification could not be completed." }, { status: 502 });
  }
}
