import { contactMessageHandlers } from "@/server/contact-message-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return contactMessageHandlers.summary();
}
