import { revalidatePath } from "next/cache";
import { getAdminAccess } from "@/server/admin";
import { isSameOriginMutation } from "@/server/request-security";
import { parseFooterUpdate } from "@/server/footer-settings";
import { saveFooterSettings } from "@/server/footer-settings";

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
    return Response.json({ error: "Footer settings are invalid." }, { status: 400 });
  }
  const parsed = parseFooterUpdate(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the footer settings and try again." }, { status: 400 });
  }

  try {
    await saveFooterSettings(parsed.data);
    revalidatePath("/");
    revalidatePath("/projects");
    revalidatePath("/admin/settings/footer");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Footer settings could not be saved." }, { status: 500 });
  }
}
