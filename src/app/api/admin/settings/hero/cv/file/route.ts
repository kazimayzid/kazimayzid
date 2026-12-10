import { getAdminAccess } from "@/server/admin";
import { getConfiguredResume, getCvFileResponse } from "@/server/hero-cv-response";
import { getHeroSettingValue } from "@/server/hero-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const settings = await getHeroSettingValue();
    const resume = await getConfiguredResume(settings.currentCvResumeId, false);
    const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
    return getCvFileResponse(resume, disposition);
  } catch {
    return Response.json({ error: "CV file is currently unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
