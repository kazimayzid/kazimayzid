import { PublishStatus } from "@/generated/prisma/client";
import { parseProjectInput, createProject } from "@/server/project-management";
import { listAdminProjects } from "@/server/project-data";
import { projectErrorResponse, readJson } from "@/server/project-api";
import { isSameOriginMutation } from "@/server/request-security";
import { getAdminAccess } from "@/server/admin";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const params = new URL(request.url).searchParams;
    const query = (params.get("q") ?? "").trim();
    const statusText = params.get("status") || null;
    const featuredText = params.get("featured") || null;
    const pageText = params.get("page");
    if (query.length > 100 || (statusText && !Object.values(PublishStatus).includes(statusText as PublishStatus)) ||
      (featuredText && featuredText !== "true" && featuredText !== "false") ||
      (pageText && (!/^\d+$/.test(pageText) || Number(pageText) < 1))) {
      return Response.json({ error: "Invalid project filters." }, { status: 400, headers: responseHeaders });
    }
    const result = await listAdminProjects({
      query: query || undefined,
      status: statusText as PublishStatus | undefined,
      featured: featuredText === null ? undefined : featuredText === "true",
      page: pageText ? Number(pageText) : 1,
    });
    return Response.json(result, { headers: responseHeaders });
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const input = parseProjectInput(await readJson(request), "create");
    const project = await createProject(input);
    revalidatePath("/");
    revalidatePath("/admin/projects");
    revalidatePath("/admin/dashboard");
    return Response.json({ project }, { status: 201, headers: responseHeaders });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
