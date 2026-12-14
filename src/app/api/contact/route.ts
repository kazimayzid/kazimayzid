import { handleContactPost } from "@/server/contact-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleContactPost(request);
}

export async function GET() {
  return Response.json({ error: "Method not allowed." }, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
}
