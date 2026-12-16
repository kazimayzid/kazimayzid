import { contactMessageHandlers } from "@/server/contact-message-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  return contactMessageHandlers.detail(id);
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return contactMessageHandlers.update(request, id);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  return contactMessageHandlers.remove(request, id);
}
