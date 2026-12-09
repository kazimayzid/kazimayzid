import "server-only";

import { getDb } from "@/server/db";
import { getSingleAdminEmail } from "@/server/admin-policy";
export { isSameOriginMutation as isSameOriginRequest } from "@/server/request-security";

export type InitialOwnerState = { verified: boolean; hasPasswordCredential: boolean };

export function getInitialOwnerEmail(): string | null {
  if (process.env.NEON_BRANCH !== "development" || process.env.NEON_BRANCH_ID !== "br-little-darkness-bix06uco") return null;
  return getSingleAdminEmail();
}

export async function readInitialOwnerState(email: string): Promise<InitialOwnerState | null> {
  const db = getDb();
  const rows = await db.$queryRaw<Array<{ verified: boolean; credential: boolean }>>`
    SELECT u."emailVerified" AS verified,
      EXISTS (
        SELECT 1 FROM neon_auth.account a
        WHERE a."userId" = u.id AND a."providerId" = 'credential'
      ) AS credential
    FROM neon_auth.user u
    WHERE lower(u.email) = ${email}
    LIMIT 2
  `;
  if (rows.length !== 1) return null;
  return { verified: rows[0].verified, hasPasswordCredential: rows[0].credential };
}
