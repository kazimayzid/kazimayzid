import "server-only";

import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { resolveAdminAccess as evaluateAdminAccess, type AdminSessionResult, type AdminUser } from "@/server/admin-policy";
export { getAdminEmails, normalizeEmail } from "@/server/admin-policy";

export async function resolveAdminAccess(
  getSession: () => Promise<AdminSessionResult> = () => auth.getSession() as Promise<AdminSessionResult>,
  now = Date.now(),
) {
  return evaluateAdminAccess(getSession, now);
}

export async function getAdminAccess() {
  return resolveAdminAccess();
}

export async function requireAdmin(): Promise<AdminUser> {
  const access = await getAdminAccess();
  if (!access.user) {
    if (access.response.status === 401) redirect("/admin/login?redirectTo=%2Fadmin%2Fdashboard");
    notFound();
  }
  return access.user;
}

export function userAssetPrefix(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `admin/${safeId}/`;
}
