import "server-only";

import { getDb } from "@/server/db";
import { getSingleAdminEmail } from "@/server/admin-policy";
export { isSameOriginMutation as isSameOriginRequest } from "@/server/request-security";

export type InitialOwnerState = { verified: boolean; hasPasswordCredential: boolean };

export function canRequestInitialPassword(owner: InitialOwnerState | null): boolean {
  return owner !== null && !owner.hasPasswordCredential;
}

export function getAllowlistedAdminEmail(): string | null {
  return getSingleAdminEmail();
}

export type InitialOwnerSetupBlockReason =
  | "setup_flag_disabled"
  | "not_production_deployment"
  | "branch_not_production"
  | "branch_id_missing";

export function getInitialOwnerSetupBlockReason(
  env: Record<string, string | undefined> = process.env,
): InitialOwnerSetupBlockReason | null {
  if (env.NEON_ADMIN_INITIAL_SETUP_ENABLED !== "true") return "setup_flag_disabled";
  if (env.VERCEL_ENV !== "production") return "not_production_deployment";
  if (env.NEON_BRANCH !== "production") return "branch_not_production";
  if (!env.NEON_BRANCH_ID) return "branch_id_missing";
  return null;
}

export function isInitialOwnerSetupAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return getInitialOwnerSetupBlockReason(env) === null;
}

export function getInitialOwnerEmail(): string | null {
  return isInitialOwnerSetupAllowed() ? getAllowlistedAdminEmail() : null;
}

export function getAdminAuthOrigin(requestUrl: string, env: Record<string, string | undefined> = process.env): string | null {
  let requestOrigin: string;
  try {
    requestOrigin = new URL(requestUrl).origin;
  } catch {
    return null;
  }

  const configuredOrigin = env.NEXT_PUBLIC_SITE_URL;
  if (env.VERCEL_ENV === "production" && !configuredOrigin) return null;
  if (!configuredOrigin) return requestOrigin;
  try {
    const expectedOrigin = new URL(configuredOrigin).origin;
    return expectedOrigin === requestOrigin ? expectedOrigin : null;
  } catch {
    return null;
  }
}

export async function readInitialOwnerState(email: string): Promise<InitialOwnerState | null> {
  const db = getDb();
  const rows = await db.$queryRaw<Array<{ verified: boolean; credential: boolean }>>`
    SELECT u."emailVerified" AS verified,
      EXISTS (
        SELECT 1 FROM neon_auth.account a
        WHERE a."userId" = u.id
          AND a."providerId" = 'credential'
          AND a.password IS NOT NULL
          AND a.password <> ''
      ) AS credential
    FROM neon_auth.user u
    WHERE lower(u.email) = ${email}
    LIMIT 2
  `;
  if (rows.length !== 1) return null;
  return { verified: rows[0].verified, hasPasswordCredential: rows[0].credential };
}
