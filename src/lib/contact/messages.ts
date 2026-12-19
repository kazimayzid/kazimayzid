import { z } from "zod";

export const contactMessageStatuses = ["NEW", "READ", "REPLIED", "ARCHIVED"] as const;
export type ContactMessageStatus = (typeof contactMessageStatuses)[number];

export const contactMessageFilters = ["INBOX", "ALL", ...contactMessageStatuses] as const;
export type ContactMessageFilter = (typeof contactMessageFilters)[number];
export type ContactMessageActionStatus = Exclude<ContactMessageStatus, "NEW">;

export const contactMessageFilterSchema = z.enum(contactMessageFilters);
export const contactMessageStatusActionSchema = z.object({
  status: z.enum(["READ", "REPLIED", "ARCHIVED"]),
}).strict();

export type ContactMessageOverview = {
  total: number;
  newMessages: number;
  read: number;
  replied: number;
  archived: number;
};

export type ContactMessageListItem = {
  id: string;
  name: string;
  email: string;
  inquiryType: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date | string;
  notification?: ContactNotificationSummary | null;
};

export type ContactNotificationSummary = {
  id: string;
  eventType: "OWNER_NEW_CONTACT";
  status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "OUTCOME_UNKNOWN";
  attemptCount: number;
  nextAttemptAt: Date | string;
  lastAttemptAt: Date | string | null;
  leaseUntil: Date | string | null;
  acceptedAt: Date | string | null;
  telegramMessageId: number | null;
  lastErrorCode: string | null;
};

export type ContactMessageDetails = ContactMessageListItem & {
  subject: string | null;
  updatedAt: Date | string;
  readAt: Date | string | null;
  repliedAt: Date | string | null;
  archivedAt: Date | string | null;
};

export type ContactMessageListResult = {
  messages: ContactMessageListItem[];
  page: number;
  pageSize: number;
  total: number;
  pages: number;
};

export type ContactMessageListFilters = {
  query?: string;
  status: ContactMessageFilter;
  page: number;
};

export function isContactMessageStatus(value: unknown): value is ContactMessageStatus {
  return typeof value === "string" && contactMessageStatuses.includes(value as ContactMessageStatus);
}

export function isContactMessageFilter(value: unknown): value is ContactMessageFilter {
  return typeof value === "string" && contactMessageFilters.includes(value as ContactMessageFilter);
}

export function isContactMessageActionStatus(value: unknown): value is ContactMessageActionStatus {
  return value === "READ" || value === "REPLIED" || value === "ARCHIVED";
}

export function isValidContactMessageId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);
}

