export async function rejectPublicSignup(request: Request): Promise<Response | undefined> {
  const segments = new URL(request.url).pathname.split("/").filter(Boolean);
  const authIndex = segments.indexOf("auth");
  const authAction = segments.slice(authIndex + 1, authIndex + 3).join("/");
  const isSignup = authIndex >= 0 && (authAction === "sign-up" || authAction.startsWith("sign-up/"));
  const isAutoRegisteringSignIn = ["sign-in/social", "sign-in/email-otp"].includes(authAction);
  if (isSignup || isAutoRegisteringSignIn) {
    return Response.json({ message: "This application does not accept public registrations." }, { status: 403 });
  }
  if (authAction === "email-otp/send-verification-otp") {
    try {
      const body = await request.clone().json() as { type?: unknown };
      if (body.type === "sign-in") {
        return Response.json({ message: "This application does not accept public registrations." }, { status: 403 });
      }
    } catch {
      // Let Neon Auth return its standard validation response for malformed requests.
    }
  }
}
