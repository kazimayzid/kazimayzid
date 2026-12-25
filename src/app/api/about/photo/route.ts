import { getPublicAboutContent } from "@/server/about-content";
import { getDb } from "@/server/db";
import { imageResponse } from "@/server/project-media";

export async function GET() {
  try {
    const id = (await getPublicAboutContent()).details?.photoId;
    if (id) {
      const media = await getDb().media.findFirst({
        where: { id, provider: "NEON", resourceType: "IMAGE" },
        select: { storageKey: true, mimeType: true },
      });
      if (media) {
        const response = await imageResponse(media.storageKey, media.mimeType);
        if (response) return response;
      }
    }
  } catch {
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 404 });
}
