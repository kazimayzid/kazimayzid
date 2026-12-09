import { MediaProvider, MediaResourceType } from "@/generated/prisma/client";
import { getAdminAccess, userAssetPrefix } from "@/server/admin";
import { getDb } from "@/server/db";
import { imageResponse } from "@/server/project-media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext<"/api/admin/projects/media/[id]">) {
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  try {
    const { id } = await params;
    const media = await getDb().media.findFirst({
      where: { id, provider: MediaProvider.NEON, resourceType: MediaResourceType.IMAGE },
      select: { storageKey: true, mimeType: true },
    });
    if (!media || !(media.storageKey.startsWith(userAssetPrefix(access.user.id)) || media.storageKey.startsWith("legacy/projects/"))) {
      return Response.json({ error: "Image not found." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
    return await imageResponse(media.storageKey, media.mimeType) ?? new Response(null, { status: 404 });
  } catch {
    return Response.json({ error: "Image could not be loaded." }, { status: 502, headers: { "Cache-Control": "private, no-store" } });
  }
}
