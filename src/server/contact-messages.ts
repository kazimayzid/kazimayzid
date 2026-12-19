import "server-only";

import { ContactMessageStatus as DbContactMessageStatus, Prisma, type PrismaClient } from "@/generated/prisma/client";
import type {
  ContactMessageActionStatus,
  ContactMessageDetails,
  ContactMessageFilter,
  ContactMessageListFilters,
  ContactMessageListItem,
  ContactMessageListResult,
  ContactMessageOverview,
} from "@/lib/contact/messages";
import { isValidContactMessageId } from "@/lib/contact/messages";
import { getDb } from "@/server/db";
import type { ContactNotificationSummary } from "@/lib/contact/messages";

export const ADMIN_MESSAGE_PAGE_SIZE = 20;

export class ContactMessageError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409) {
    super(message);
    this.name = "ContactMessageError";
  }
}

type ContactMessageReadClient = Pick<PrismaClient, "contactMessage">;
type ContactMessageMutationClient = Pick<PrismaClient, "$transaction"> & Pick<PrismaClient, "contactMessage">;

const listSelect = {
  id: true,
  name: true,
  email: true,
  inquiryType: true,
  message: true,
  status: true,
  createdAt: true,
  notifications: {
    where: { eventType: "OWNER_NEW_CONTACT" },
    take: 1,
    select: {
      id: true, eventType: true, status: true, attemptCount: true, nextAttemptAt: true,
      lastAttemptAt: true, leaseUntil: true, acceptedAt: true, telegramMessageId: true, lastErrorCode: true,
    },
  },
} as const;

const detailSelect = {
  ...listSelect,
  subject: true,
  updatedAt: true,
  readAt: true,
  repliedAt: true,
  archivedAt: true,
} as const;

export async function getContactMessageOverview(
  client: ContactMessageReadClient = getDb(),
): Promise<ContactMessageOverview> {
  const groups = await client.contactMessage.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = { NEW: 0, READ: 0, REPLIED: 0, ARCHIVED: 0 };
  for (const group of groups) counts[group.status] = group._count._all;
  return {
    total: counts.NEW + counts.READ + counts.REPLIED + counts.ARCHIVED,
    newMessages: counts.NEW,
    read: counts.READ,
    replied: counts.REPLIED,
    archived: counts.ARCHIVED,
  };
}

function statusWhere(status: ContactMessageFilter) {
  if (status === "INBOX") return { status: { not: DbContactMessageStatus.ARCHIVED } };
  if (status === "ALL") return {};
  return { status: status as DbContactMessageStatus };
}

export async function listContactMessages(
  filters: ContactMessageListFilters,
  client: ContactMessageReadClient = getDb(),
): Promise<ContactMessageListResult> {
  const query = filters.query?.trim() ?? "";
  const page = Math.max(1, Math.floor(filters.page));
  const where = {
    ...statusWhere(filters.status),
    ...(query ? {
      OR: [
        { name: { contains: query, mode: "insensitive" as const } },
        { email: { contains: query, mode: "insensitive" as const } },
      ],
    } : {}),
  };
  const [messages, total] = await Promise.all([
    client.contactMessage.findMany({
      where,
      select: listSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * ADMIN_MESSAGE_PAGE_SIZE,
      take: ADMIN_MESSAGE_PAGE_SIZE,
    }),
    client.contactMessage.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / ADMIN_MESSAGE_PAGE_SIZE));
  const items = messages.map((message) => {
    const { notifications, ...item } = message;
    return { ...item, notification: (notifications[0] as ContactNotificationSummary | undefined) ?? null };
  });
  return {
    messages: items as ContactMessageListItem[],
    page: Math.min(page, pages),
    pageSize: ADMIN_MESSAGE_PAGE_SIZE,
    total,
    pages,
  };
}

export async function getContactMessage(
  id: string,
  client: ContactMessageReadClient = getDb(),
): Promise<ContactMessageDetails | null> {
  if (!isValidContactMessageId(id)) throw new ContactMessageError("Invalid message ID.", 400);
  const result = await client.contactMessage.findUnique({ where: { id }, select: detailSelect });
  if (!result) return null;
  const { notifications, ...message } = result;
  return { ...message, notification: (notifications[0] as ContactNotificationSummary | undefined) ?? null } as ContactMessageDetails;
}

const allowedTransitions: Record<DbContactMessageStatus, readonly ContactMessageActionStatus[]> = {
  NEW: ["READ", "REPLIED", "ARCHIVED"],
  READ: ["REPLIED", "ARCHIVED"],
  REPLIED: ["ARCHIVED"],
  ARCHIVED: [],
};

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageActionStatus,
  client: ContactMessageMutationClient = getDb(),
  now = new Date(),
): Promise<ContactMessageDetails> {
  if (!isValidContactMessageId(id)) throw new ContactMessageError("Invalid message ID.", 400);

  return client.$transaction(async (transaction) => {
    const current = await transaction.contactMessage.findUnique({
      where: { id },
      select: { id: true, status: true, updatedAt: true, readAt: true, repliedAt: true, archivedAt: true },
    });
    if (!current) throw new ContactMessageError("Message not found.", 404);
    if (current.status === status) {
      const unchanged = await transaction.contactMessage.findUnique({ where: { id }, select: detailSelect });
      if (!unchanged) throw new ContactMessageError("Message not found.", 404);
      return unchanged as ContactMessageDetails;
    }
    if (!allowedTransitions[current.status].includes(status)) {
      throw new ContactMessageError("This message cannot move to that status.", 409);
    }

    const changedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
    const data: Prisma.ContactMessageUpdateManyMutationInput = { status, updatedAt: changedAt };
    if (status === "READ" && !current.readAt) data.readAt = changedAt;
    if (status === "REPLIED" && !current.repliedAt) data.repliedAt = changedAt;
    if (status === "ARCHIVED" && !current.archivedAt) data.archivedAt = changedAt;

    const updated = await transaction.contactMessage.updateMany({
      where: { id, updatedAt: current.updatedAt },
      data,
    });
    if (updated.count !== 1) throw new ContactMessageError("This message changed. Refresh and try again.", 409);
    const result = await transaction.contactMessage.findUnique({ where: { id }, select: detailSelect });
    if (!result) throw new ContactMessageError("Message not found.", 404);
    return result as ContactMessageDetails;
  });
}

export async function deleteContactMessage(
  id: string,
  client: Pick<PrismaClient, "$transaction"> = getDb(),
): Promise<void> {
  if (!isValidContactMessageId(id)) throw new ContactMessageError("Invalid message ID.", 400);
  await client.$transaction(async (transaction) => {
    const result = await transaction.contactMessage.deleteMany({ where: { id } });
    if (result.count !== 1) throw new ContactMessageError("Message not found.", 404);
  });
}

