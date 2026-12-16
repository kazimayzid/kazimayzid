import { contactMessageHandlers } from "@/server/contact-message-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return contactMessageHandlers.list(request);
}
