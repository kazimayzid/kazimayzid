export type AdminUser = { id: string; email: string };
type SessionSnapshot = {
  session: { expiresAt: Date | string };
  user: { id: string; email?: string | null; emailVerified?: boolean; banned?: boolean; banExpires?: Date | string | null };
};
export type AdminSessionResult = { data?: SessionSnapshot | null; error?: unknown };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getAdminEmails(value = process.env.NEON_ADMIN_EMAILS ?? ""): Set<string> {
  return new Set(value.split(",").map(normalizeEmail).filter((email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
  ));
}

export function getSingleAdminEmail(value = process.env.NEON_ADMIN_EMAILS ?? ""): string | null {
  const entries = value.split(",").map(normalizeEmail);
  if (entries.length !== 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entries[0])) return null;
  return entries[0];
}

function isValidDate(value: Date | string | null | undefined): number {
  if (!value) return Number.NaN;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : Number.NaN;
}

export async function resolveAdminAccess(
  getSession: () => Promise<AdminSessionResult>,
  now = Date.now(),
  allowlist = process.env.NEON_ADMIN_EMAILS ?? "",
): Promise<{ user: AdminUser; response?: never } | { user?: never; response: Response }> {
  let result: AdminSessionResult;
  try {
    result = await getSession();
  } catch {
    return { response: Response.json({ error: "Access denied." }, { status: 401 }) };
  }

  const session = result.data;
  if (result.error || !session?.user || !session.session) {
    return { response: Response.json({ error: "Access denied." }, { status: 401 }) };
  }
  const expiresAt = isValidDate(session.session.expiresAt);
  const email = typeof session.user.email === "string" ? normalizeEmail(session.user.email) : "";
  const banExpires = isValidDate(session.user.banExpires);
  const isBanned = session.user.banned === true || (Number.isFinite(banExpires) && banExpires > now);
  const ownerEmail = getSingleAdminEmail(allowlist);
  if (typeof session.user.id !== "string" || !session.user.id || !Number.isFinite(expiresAt) || expiresAt <= now || !session.user.emailVerified || isBanned || !email || !ownerEmail || email !== ownerEmail) {
    return { response: Response.json({ error: "Access denied." }, { status: 403 }) };
  }
  return { user: { id: session.user.id, email } };
}
