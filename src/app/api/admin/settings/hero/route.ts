import { revalidatePath } from "next/cache";
import { getAdminAccess } from "@/server/admin";
import { getDb } from "@/server/db";
import { getHeroSettingValue, saveHeroSettingValue } from "@/server/hero-settings";
import { heroSettingsUpdateSchema } from "@/lib/hero-settings/schema";
import { isSameOriginMutation } from "@/server/request-security";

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
    return Response.json({ error: "Settings data is invalid." }, { status: 400 });
  }
  const parsed = heroSettingsUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the Hero settings and social profiles." }, { status: 400 });
  }

  try {
    const db = getDb();
    await db.$transaction(async (tx) => {
      const current = await getHeroSettingValue(tx);
      await saveHeroSettingValue({ ...current, ...parsed.data.cta }, tx);
      await tx.socialLink.deleteMany();
      if (parsed.data.socialLinks.length) {
        await tx.socialLink.createMany({
          data: parsed.data.socialLinks.map((link, sortOrder) => ({
            platform: link.platform,
            label: link.label,
            url: link.url,
            isVisible: link.isVisible,
            sortOrder,
          })),
        });
      }
    });
    revalidatePath("/");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Hero settings could not be saved." }, { status: 500 });
  }
}
