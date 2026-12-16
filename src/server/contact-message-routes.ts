import "server-only";

import { revalidatePath } from "next/cache";
import type { ContactMessageActionStatus } from "@/lib/contact/messages";
import { getAdminAccess } from "@/server/admin";
import { createContactMessageHandlers } from "@/server/contact-message-api";
import {
  deleteContactMessage,
  getContactMessage,
  getContactMessageOverview,
  listContactMessages,
  updateContactMessageStatus,
} from "@/server/contact-messages";
import { isSameOriginMutation } from "@/server/request-security";

export const contactMessageHandlers = createContactMessageHandlers({
  authorize: getAdminAccess,
  isSameOrigin: isSameOriginMutation,
  getOverview: getContactMessageOverview,
  list: listContactMessages,
  get: getContactMessage,
  updateStatus: async (id, status) => {
    const message = await updateContactMessageStatus(id, status as ContactMessageActionStatus);
    revalidatePath("/admin/messages");
    revalidatePath(`/admin/messages/${id}`);
    revalidatePath("/admin/dashboard");
    return message;
  },
  remove: async (id) => {
    await deleteContactMessage(id);
    revalidatePath("/admin/messages");
    revalidatePath(`/admin/messages/${id}`);
    revalidatePath("/admin/dashboard");
  },
});
