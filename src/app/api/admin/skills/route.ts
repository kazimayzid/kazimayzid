import { revalidatePath } from "next/cache";
import { getAdminAccess } from "@/server/admin";
import { isSameOriginMutation } from "@/server/request-security";
import { skillRecordsUpdateSchema } from "@/lib/skills/flow";
import { addMissingFlowSkills, getAdminSkills, updateAdminSkills } from "@/server/skills";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Skill action is invalid." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || !("action" in payload) || payload.action !== "ADD_MISSING_FLOW_SKILLS") {
    return Response.json({ error: "Choose a supported skill action." }, { status: 400 });
  }
  try {
    const added = await addMissingFlowSkills();
    revalidatePath("/");
    revalidatePath("/admin/skills");
    const skills = await getAdminSkills();
    return Response.json({ added, skills }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Missing skills could not be added." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Skill settings are invalid." }, { status: 400 });
  }
  const parsed = skillRecordsUpdateSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the skill settings." }, { status: 400 });
  try {
    await updateAdminSkills(parsed.data.skills.map((skill) => ({
      id: skill.id,
      description: skill.description ?? null,
      icon: skill.icon ?? null,
      proficiency: skill.proficiency ?? null,
      featured: skill.featured,
      sortOrder: skill.sortOrder,
      isVisible: skill.isVisible,
    })));
    revalidatePath("/");
    revalidatePath("/admin/skills");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Skill settings could not be saved." }, { status: 500 });
  }
}
