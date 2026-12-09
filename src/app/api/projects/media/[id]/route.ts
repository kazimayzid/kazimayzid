import { getPublicProjectImage } from "@/server/project-media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext<"/api/projects/media/[id]">) {
  try {
    const { id } = await params;
    const image = await getPublicProjectImage(id);
    return image ?? Response.json({ error: "Image not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Image could not be loaded." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
