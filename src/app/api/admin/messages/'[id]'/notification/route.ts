import { contactNotificationHandlers } from "@/server/contact-notification-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return contactNotificationHandlers.retry(request, id);
}
