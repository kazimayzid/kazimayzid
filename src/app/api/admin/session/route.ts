import { getAdminAccess } from "@/server/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  return Response.json({ user: access.user }, { headers: { "Cache-Control": "private, no-store" } });
}
