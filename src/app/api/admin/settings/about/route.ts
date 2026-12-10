import { revalidatePath } from "next/cache";
import { aboutMutationSchema } from "@/lib/about/schema";
import { getAdminAccess } from "@/server/admin";
import { isSameOriginMutation } from "@/server/request-security";
import { saveAboutContent } from "@/server/about-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "About content is invalid." }, { status: 400 });
  }

  const parsed = aboutMutationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the About content and try again." }, { status: 400 });
  }

  try {
    const settings = await saveAboutContent(parsed.data.content, parsed.data.intent);
    revalidatePath("/");
    revalidatePath("/admin/settings/about");
    return Response.json(settings, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "About content could not be saved." }, { status: 500 });
  }
}
