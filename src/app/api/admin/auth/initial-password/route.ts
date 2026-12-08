import { auth } from "@/lib/auth/server";
import { getInitialOwnerEmail, isSameOriginRequest, readInitialOwnerState } from "@/server/initial-owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let lastRequestAt = 0;
const resendCooldownMs = 60_000;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const email = getInitialOwnerEmail();
  if (!email) return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });

  let owner: Awaited<ReturnType<typeof readInitialOwnerState>>;
  try {
    owner = await readInitialOwnerState(email);
  } catch {
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }
  if (!owner) return Response.json({ error: "Initial password setup is unavailable." }, { status: 404 });
  if (!owner.hasPasswordCredential) return Response.json({ error: "Password setup is unavailable for this account." }, { status: 409 });
  if (Date.now() - lastRequestAt < resendCooldownMs) {
    return Response.json({ error: "Please wait before requesting another setup link." }, { status: 429 });
  }

  const requestUrl = new URL(request.url);
  const origin = requestUrl.origin;
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin
    : origin;
  if (configuredOrigin !== origin || requestUrl.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(requestUrl.hostname)) {
    return Response.json({ error: "Initial password setup is unavailable." }, { status: 503 });
  }

  lastRequestAt = Date.now();
  try {
    const result = await auth.requestPasswordReset({
      email,
      redirectTo: new URL("/admin/reset-password", configuredOrigin).toString(),
    });
    if (result.error) return Response.json({ error: "The setup email could not be sent. Try again later." }, { status: 502 });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The setup email could not be sent. Try again later." }, { status: 502 });
  }
}
