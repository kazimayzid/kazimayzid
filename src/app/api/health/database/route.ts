import { getDb } from "@/server/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    await getDb().$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
    return Response.json({ status: "ok", service: "postgres" });
  } catch {
    return Response.json({ status: "unavailable", service: "postgres" }, { status: 503 });
  }
}
