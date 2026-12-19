import "server-only";

import { z } from "zod";
import type { AdminUser } from "@/server/admin-policy";
import { ContactNotificationError, type ContactNotificationSummary } from "@/server/telegram-notifications";

type Access = { user: AdminUser; response?: never } | { user?: never; response: Response };
type Dependencies = {
  authorize: () => Promise<Access>;
  isSameOrigin: (request: Request) => boolean;
  retry: (messageId: string, confirmPossibleDuplicate: boolean, confirmConfigurationCorrected: boolean) => Promise<unknown>;
  getSummary: (messageId: string) => Promise<ContactNotificationSummary | null>;
};

const retrySchema = z.object({
  confirmPossibleDuplicate: z.boolean().optional().default(false),
  confirmConfigurationCorrected: z.boolean().optional().default(false),
}).strict();

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function createContactNotificationHandlers(dependencies: Dependencies) {
  return {
    async retry(request: Request, messageId: string) {
      if (!dependencies.isSameOrigin(request)) return json({ error: "Request rejected." }, 403);
      const access = await dependencies.authorize();
      if (!access.user) return json({ error: "Access denied." }, access.response.status === 401 ? 401 : 403);
      if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
        return json({ error: "Send the retry confirmation as JSON." }, 415);
      }
      let body: unknown;
      try { body = await request.json(); } catch { return json({ error: "Check the retry request and try again." }, 400); }
      const parsed = retrySchema.safeParse(body);
      if (!parsed.success) return json({ error: "Invalid retry request." }, 400);

      try {
        await dependencies.retry(messageId, parsed.data.confirmPossibleDuplicate, parsed.data.confirmConfigurationCorrected);
        const notification = await dependencies.getSummary(messageId);
        return notification ? json({ notification }) : json({ error: "Notification record not found." }, 404);
      } catch (error) {
        if (error instanceof ContactNotificationError) return json({ error: error.message }, error.status);
        console.error("Admin contact notification retry failed.");
        return json({ error: "Notification retry could not be completed." }, 500);
      }
    },
  };
}
