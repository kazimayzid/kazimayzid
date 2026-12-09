import { getAdminAccess } from "@/server/admin";
import { getAdminProject } from "@/server/project-data";
import { deleteProject, parseProjectInput, updateProject } from "@/server/project-management";
import { projectErrorResponse, readJson } from "@/server/project-api";
import { isSameOriginMutation } from "@/server/request-security";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const responseHeaders = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, { params }: Context) {
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const project = await getAdminProject(id);
    return project
      ? Response.json({ project }, { headers: responseHeaders })
      : Response.json({ error: "Project not found." }, { status: 404, headers: responseHeaders });
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const input = parseProjectInput(await readJson(request), "update");
    const project = await updateProject(id, input);
    revalidatePath("/");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${id}/edit`);
    revalidatePath("/admin/dashboard");
    return Response.json({ project }, { headers: responseHeaders });
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const body = await readJson(request) as { expectedUpdatedAt?: unknown };
    await deleteProject(id, body.expectedUpdatedAt);
    revalidatePath("/");
    revalidatePath("/admin/projects");
    revalidatePath("/admin/dashboard");
    return new Response(null, { status: 204, headers: responseHeaders });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
