import "server-only";

import type { AdminUser } from "@/server/admin-policy";
import {
  contactMessageStatusActionSchema,
  isContactMessageFilter,
  isValidContactMessageId,
  type ContactMessageActionStatus,
  type ContactMessageListFilters,
  type ContactMessageListResult,
  type ContactMessageOverview,
} from "@/lib/contact/messages";
import { ContactMessageError } from "@/server/contact-messages";

const headers = { "Cache-Control": "private, no-store" };

type Access = { user: AdminUser; response?: never } | { user?: never; response: Response };
type Dependencies = {
  authorize: () => Promise<Access>;
  isSameOrigin: (request: Request) => boolean;
  getOverview: () => Promise<ContactMessageOverview>;
  list: (filters: ContactMessageListFilters) => Promise<ContactMessageListResult>;
  get: (id: string) => Promise<unknown | null>;
  updateStatus: (id: string, status: ContactMessageActionStatus) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
};

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers });
}

function accessResponse(access: Access) {
  if (access.user) return null;
  return json({ error: "Access denied." }, access.response.status === 401 ? 401 : 403);
}

function serverError(message: string) {
  console.error("Admin contact message request failed.");
  return json({ error: message }, 500);
}

function serviceError(error: unknown, fallback: string) {
  if (error instanceof ContactMessageError) return json({ error: error.message }, error.status);
  return serverError(fallback);
}

export function createContactMessageHandlers(dependencies: Dependencies) {
  return {
    async list(request: Request) {
      const access = await dependencies.authorize();
      const denied = accessResponse(access);
      if (denied) return denied;

      const params = new URL(request.url).searchParams;
      const query = (params.get("q") ?? "").trim();
      const status = params.get("status") ?? "INBOX";
      const pageText = params.get("page");
      if (query.length > 100 || !isContactMessageFilter(status) ||
        (pageText !== null && (!/^\d+$/.test(pageText) || Number(pageText) < 1 || Number(pageText) > 10000))) {
        return json({ error: "Invalid message filters." }, 400);
      }

      try {
        const result = await dependencies.list({
          query: query || undefined,
          status,
          page: pageText ? Number(pageText) : 1,
        });
        return json(result);
      } catch (error) {
        return serviceError(error, "Messages could not be loaded. Please try again.");
      }
    },

    async summary() {
      const access = await dependencies.authorize();
      const denied = accessResponse(access);
      if (denied) return denied;
      try {
        return json(await dependencies.getOverview());
      } catch (error) {
        return serviceError(error, "Message counts could not be loaded.");
      }
    },

    async detail(id: string) {
      const access = await dependencies.authorize();
      const denied = accessResponse(access);
      if (denied) return denied;
      if (!isValidContactMessageId(id)) return json({ error: "Invalid message ID." }, 400);
      try {
        const message = await dependencies.get(id);
        return message ? json({ message }) : json({ error: "Message not found." }, 404);
      } catch (error) {
        return serviceError(error, "Message could not be loaded.");
      }
    },

    async update(request: Request, id: string) {
      if (!dependencies.isSameOrigin(request)) return json({ error: "Request rejected." }, 403);
      const access = await dependencies.authorize();
      const denied = accessResponse(access);
      if (denied) return denied;
      if (!isValidContactMessageId(id)) return json({ error: "Invalid message ID." }, 400);
      if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
        return json({ error: "Send the message status as JSON." }, 415);
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Check the message status and try again." }, 400);
      }
      const parsed = contactMessageStatusActionSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Invalid message status." }, 400);
      try {
        return json({ message: await dependencies.updateStatus(id, parsed.data.status) });
      } catch (error) {
        return serviceError(error, "Message status could not be updated.");
      }
    },

    async remove(request: Request, id: string) {
      if (!dependencies.isSameOrigin(request)) return json({ error: "Request rejected." }, 403);
      const access = await dependencies.authorize();
      const denied = accessResponse(access);
      if (denied) return denied;
      if (!isValidContactMessageId(id)) return json({ error: "Invalid message ID." }, 400);
      try {
        await dependencies.remove(id);
        return new Response(null, { status: 204, headers });
      } catch (error) {
        return serviceError(error, "Message could not be deleted.");
      }
    },
  };
}

