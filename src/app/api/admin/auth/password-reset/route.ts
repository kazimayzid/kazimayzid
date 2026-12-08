import { auth } from "@/lib/auth/server";
import { getInitialOwnerEmail, isSameOriginRequest, readInitialOwnerState } from "@/server/initial-owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let lastRequestAt = 0;
const resendCooldownMs = 30_000;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  let body: { email?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid email address." }, { status: 400 }); }
  if (typeof body.email !== "string" || body.email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const email = body.email.trim().toLowerCase();
  const ownerEmail = getInitialOwnerEmail();
  if (!ownerEmail) return Response.json({ error: "Password recovery is unavailable." }, { status: 503 });
  if (email !== ownerEmail) return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  if (Date.now() - lastRequestAt < resendCooldownMs) return Response.json({ error: "Please wait before requesting another link." }, { status: 429 });

  try {
    const owner = await readInitialOwnerState(ownerEmail);
    if (!owner?.hasPasswordCredential) return Response.json({ error: "Password recovery is unavailable." }, { status: 503 });
    const origin = new URL(request.url).origin;
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin : origin;
    if (configuredOrigin !== origin) return Response.json({ error: "Password recovery is unavailable." }, { status: 503 });
    lastRequestAt = Date.now();
    const result = await auth.requestPasswordReset({ email: ownerEmail, redirectTo: new URL("/admin/reset-password", configuredOrigin).toString() });
    if (result.error) return Response.json({ error: "The reset email could not be sent. Try again later." }, { status: 502 });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Password recovery is temporarily unavailable." }, { status: 502 });
  }
}
