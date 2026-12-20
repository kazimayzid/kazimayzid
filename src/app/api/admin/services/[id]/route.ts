import { getAdminAccess } from "@/server/admin";
import { deleteService, parseServiceInput, updateService } from "@/server/service-management";
import { serviceErrorResponse, readServiceJson } from "@/server/service-api";
import { isSameOriginMutation } from "@/server/request-security";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const service = await updateService(id, parseServiceInput(await readServiceJson(request), "update"));
    revalidatePath("/");
    revalidatePath("/admin/services");
    revalidatePath(`/admin/services/${id}/edit`);
    revalidatePath("/admin/dashboard");
    return Response.json({ service }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const body = await readServiceJson(request) as { expectedUpdatedAt?: unknown };
    await deleteService(id, body.expectedUpdatedAt);
    revalidatePath("/");
    revalidatePath("/admin/services");
    revalidatePath("/admin/dashboard");
    return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
