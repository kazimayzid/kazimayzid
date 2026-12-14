export async function rejectPublicSignup(request: Request): Promise<Response | undefined> {
  let segments: string[];
  try {
    segments = new URL(request.url).pathname.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment).toLowerCase());
  } catch {
    return Response.json({ message: "This authentication operation is unavailable." }, { status: 404 });
  }
  const authIndex = segments.indexOf("auth");
  const authAction = segments.slice(authIndex + 1, authIndex + 3).join("/");
  if (authIndex < 0) return;

  const method = request.method.toUpperCase();
  const allowedMethods: Record<string, string> = {
    "get-session": "GET",
    "sign-in/email": "POST",
    "sign-out": "POST",
    "reset-password": "POST",
  };
  const expectedLength = authAction.includes("/") ? authIndex + 3 : authIndex + 2;
  if (allowedMethods[authAction] === method && segments.length === expectedLength) return;

  const accountCreationAttempt = authAction === "sign-up" || authAction.startsWith("sign-up/") ||
    authAction.startsWith("sign-in/") || authAction.startsWith("magic-link/") ||
    authAction.startsWith("phone-number/") || authAction.startsWith("oauth2/") ||
    authAction === "email-otp/send-verification-otp" || authAction === "request-password-reset" ||
    authAction === "send-verification-otp";
  return Response.json(
    { message: accountCreationAttempt ? "This application does not accept public registrations." : "This authentication operation is unavailable." },
    { status: accountCreationAttempt ? 403 : 404 },
  );
}
