import { getAdminAccess } from "@/server/admin";
import { createService, parseServiceInput } from "@/server/service-management";
import { serviceErrorResponse, readServiceJson } from "@/server/service-api";
import { isSameOriginMutation } from "@/server/request-security";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const service = await createService(parseServiceInput(await readServiceJson(request), "create"));
    revalidatePath("/");
    revalidatePath("/admin/services");
    revalidatePath("/admin/dashboard");
    return Response.json({ service }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
