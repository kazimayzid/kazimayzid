import { getAdminAccess } from "@/server/admin";
import { projectErrorResponse, readJson } from "@/server/project-api";
import { reorderProject, ProjectMutationError } from "@/server/project-management";
import { isSameOriginMutation } from "@/server/request-security";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const body = await readJson(request);
    if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string" ||
      !("direction" in body) || (body.direction !== "up" && body.direction !== "down")) {
      throw new ProjectMutationError("Choose a valid project order.", 400);
    }
    await reorderProject(body.id, body.direction);
    revalidatePath("/");
    revalidatePath("/admin/projects");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
