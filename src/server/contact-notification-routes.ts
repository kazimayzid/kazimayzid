import "server-only";

import { revalidatePath } from "next/cache";
import { getAdminAccess } from "@/server/admin";
import { isSameOriginMutation } from "@/server/request-security";
import { createContactNotificationHandlers } from "@/server/contact-notification-api";
import { getContactNotificationSummary, retryContactNotification } from "@/server/telegram-notifications";

export const contactNotificationHandlers = createContactNotificationHandlers({
  authorize: getAdminAccess,
  isSameOrigin: isSameOriginMutation,
  retry: async (messageId, confirmPossibleDuplicate, confirmConfigurationCorrected) => {
    const result = await retryContactNotification(messageId, confirmPossibleDuplicate, undefined, undefined, {
      confirmConfigurationCorrected,
    });
    revalidatePath("/admin/messages");
    revalidatePath(`/admin/messages/${messageId}`);
    revalidatePath("/admin/dashboard");
    return result;
  },
  getSummary: getContactNotificationSummary,
});
