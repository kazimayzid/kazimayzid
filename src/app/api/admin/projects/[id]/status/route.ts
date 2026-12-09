import { PublishStatus } from "@/generated/prisma/client";
import { getAdminAccess } from "@/server/admin";
import { projectErrorResponse, readJson } from "@/server/project-api";
import { setProjectStatus, ProjectMutationError } from "@/server/project-management";
import { isSameOriginMutation } from "@/server/request-security";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: RouteContext<"/api/admin/projects/[id]/status">) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const body = await readJson(request);
    if (!body || typeof body !== "object" || !("status" in body) || !("expectedUpdatedAt" in body) ||
      !Object.values(PublishStatus).includes(body.status as PublishStatus)) {
      throw new ProjectMutationError("Choose a valid publication status.", 400);
    }
    const { id } = await params;
    await setProjectStatus(id, body.status as PublishStatus, body.expectedUpdatedAt);
    revalidatePath("/");
    revalidatePath("/admin/projects");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
