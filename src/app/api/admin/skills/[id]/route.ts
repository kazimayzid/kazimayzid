import { revalidatePath } from "next/cache";
import { getAdminAccess } from "@/server/admin";
import { isSameOriginMutation } from "@/server/request-security";
import { deleteAdminSkill } from "@/server/skills";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  const { id } = await context.params;
  if (!id || id.length > 100) return Response.json({ error: "Skill was not found." }, { status: 404 });
  try {
    const deleted = await deleteAdminSkill(id);
    if (!deleted) return Response.json({ error: "Skill was not found." }, { status: 404 });
    revalidatePath("/");
    revalidatePath("/admin/skills");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Skill could not be deleted." }, { status: 500 });
  }
}
