import { getConfiguredResume, getCvFileResponse } from "@/server/hero-cv-response";
import { getHeroSettingValue } from "@/server/hero-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getHeroSettingValue();
    const resume = await getConfiguredResume(settings.currentCvResumeId, true);
    return getCvFileResponse(resume, "attachment");
  } catch {
    return Response.json({ error: "CV file is currently unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
