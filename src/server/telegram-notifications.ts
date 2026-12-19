import "server-only";

import {
  ContactNotificationEvent,
  ContactNotificationStatus,
  type PrismaClient,
} from "@/generated/prisma/client";
import { parsePublicEnv, parseServerEnv } from "@/lib/env";
import { isValidContactMessageId } from "@/lib/contact/messages";
import { getContactNotificationFailureKind } from "@/lib/contact/notification-retry";
import { getDb } from "@/server/db";

export const TELEGRAM_NOTIFICATION_MAX_ATTEMPTS = 5;
export const TELEGRAM_NOTIFICATION_LEASE_MS = 20_000;
const TELEGRAM_TIMEOUT_MS = 8_000;
const MAX_RETRY_DELAY_MS = 24 * 60 * 60 * 1000;

export type TelegramConfiguration =
  | { kind: "ready"; token: string; chatId: string }
  | { kind: "missing" }
  | { kind: "incomplete" };

export function resolveTelegramConfiguration(env: Record<string, string | undefined>): TelegramConfiguration {
  const token = env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const chatId = env.TELEGRAM_CHAT_ID?.trim() ?? "";
  if (!token && !chatId) return { kind: "missing" };
  if (!/^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(token) || !/^[1-9]\d{0,19}$/.test(chatId)) {
    return { kind: "incomplete" };
  }
  return { kind: "ready", token, chatId };
}

export type TelegramSendResult =
  | { kind: "accepted"; messageId: number }
  | { kind: "failed"; code: string; retryable: boolean; retryAfterSeconds?: number }
  | { kind: "unknown"; code: string };

type TelegramApiReply = {
  ok?: unknown;
  result?: { message_id?: unknown };
  error_code?: unknown;
  parameters?: { retry_after?: unknown };
};

function safeTelegramErrorCode(status: number, errorCode: unknown): string {
  const code = typeof errorCode === "number" ? errorCode : status;
  if (code === 401) return "TELEGRAM_UNAUTHORIZED";
  if (code === 403) return "TELEGRAM_FORBIDDEN";
  if (code === 400) return "TELEGRAM_BAD_REQUEST";
  if (code === 429) return "TELEGRAM_RATE_LIMITED";
  if (code >= 500) return "TELEGRAM_PROVIDER_UNAVAILABLE";
  return "TELEGRAM_REQUEST_REJECTED";
}

/** Sends plain text to the one configured private chat. No provider data is logged. */
export async function sendTelegramMessage(
  token: string,
  chatId: string,
  text: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<TelegramSendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TELEGRAM_TIMEOUT_MS);
  try {
    const response = await (options.fetchImpl ?? fetch)(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: controller.signal,
        cache: "no-store",
      },
    );
    const reply = await response.json().catch(() => null) as TelegramApiReply | null;
    if (response.ok && (!reply || typeof reply.ok !== "boolean")) {
      return { kind: "unknown", code: "TELEGRAM_RESPONSE_UNCONFIRMED" };
    }
    if (!response.ok || reply?.ok !== true) {
      const code = safeTelegramErrorCode(response.status, reply?.error_code);
      const retryable = response.status === 429 || response.status >= 500 || reply?.error_code === 429;
      const retryAfter = reply?.parameters?.retry_after;
      return {
        kind: "failed",
        code,
        retryable,
        ...(retryAfter && typeof retryAfter === "number" && Number.isFinite(retryAfter) && retryAfter > 0
          ? { retryAfterSeconds: Math.min(86_400, Math.ceil(retryAfter)) }
          : {}),
      };
    }
    const messageId = reply?.result?.message_id;
    if (typeof messageId !== "number" || !Number.isSafeInteger(messageId) || messageId < 1) {
      return { kind: "unknown", code: "TELEGRAM_RESPONSE_UNCONFIRMED" };
    }
    return { kind: "accepted", messageId };
  } catch {
    // A connection loss can happen after Telegram accepted the send.
    return { kind: "unknown", code: "TELEGRAM_NETWORK_OUTCOME_UNKNOWN" };
  } finally {
    clearTimeout(timer);
  }
}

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

type OutboxClient = Pick<PrismaClient, "contactNotificationOutbox" | "$transaction">;

export async function getContactNotificationSummary(
  contactMessageId: string,
  client: Pick<PrismaClient, "contactNotificationOutbox"> = getDb(),
): Promise<ContactNotificationSummary | null> {
  if (!isValidContactMessageId(contactMessageId)) return null;
  const row = await client.contactNotificationOutbox.findUnique({
    where: { contactMessageId_eventType: { contactMessageId, eventType: ContactNotificationEvent.OWNER_NEW_CONTACT } },
    select: {
      id: true, eventType: true, status: true, attemptCount: true, nextAttemptAt: true,
      lastAttemptAt: true, leaseUntil: true, acceptedAt: true, telegramMessageId: true, lastErrorCode: true,
    },
  });
  return row as ContactNotificationSummary | null;
}

function buildNotificationText(message: {
  name: string;
  email: string;
  inquiryType: string;
  message: string;
  createdAt: Date;
}, canonicalOrigin: string): string {
  const preview = Array.from(message.message.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")).slice(0, 380).join("");
  const suffix = Array.from(message.message).length > 380 ? "…" : "";
  const inboxUrl = new URL("/admin/messages", canonicalOrigin).toString();
  return [
    "New Portfolio Contact",
    "",
    `From: ${message.name}`,
    `Email: ${message.email}`,
    `Inquiry: ${message.inquiryType.replaceAll("_", " ")}`,
    `Received: ${message.createdAt.toISOString()}`,
    "",
    "Message:",
    `${preview}${suffix}`,
    "",
    "Open Admin Inbox:",
    inboxUrl,
  ].join("\n").slice(0, 3900);
}

function hasValidCurrentNotificationConfiguration(env: Record<string, string | undefined>): boolean {
  if (resolveTelegramConfiguration(env).kind !== "ready") return false;
  try {
    const configured = parsePublicEnv(env).NEXT_PUBLIC_SITE_URL;
    if (!configured) return false;
    const parsed = new URL(configured);
    return (parsed.protocol === "https:" || parsed.protocol === "http:")
      && !parsed.username && !parsed.password
      && !(env.VERCEL_ENV === "production" && parsed.protocol !== "https:");
  } catch {
    return false;
  }
}

type ProcessResult = { status: ContactNotificationSummary["status"] | "NOT_FOUND" | "NOT_ELIGIBLE" };

async function markConfigurationFailure(
  id: string,
  code: string,
  client: Pick<PrismaClient, "contactNotificationOutbox">,
): Promise<ProcessResult> {
  const result = await client.contactNotificationOutbox.updateMany({
    where: { id, status: { in: [ContactNotificationStatus.PENDING, ContactNotificationStatus.FAILED] } },
    data: { status: ContactNotificationStatus.FAILED, leaseUntil: null, lastErrorCode: code, nextAttemptAt: new Date() },
  });
  if (result.count === 0) return { status: "NOT_ELIGIBLE" };
  return { status: ContactNotificationStatus.FAILED };
}

/** Claims a row in a short transaction, then calls Telegram only after the claim commits. */
export async function processContactNotification(
  id: string,
  options: {
    client?: OutboxClient;
    env?: Record<string, string | undefined>;
    send?: typeof sendTelegramMessage;
    now?: Date;
  } = {},
): Promise<ProcessResult> {
  const client = options.client ?? getDb();
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const telegramEnv = parseServerEnv(env);
  const configuration = resolveTelegramConfiguration({
    TELEGRAM_BOT_TOKEN: telegramEnv.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: telegramEnv.TELEGRAM_CHAT_ID,
  });
  if (configuration.kind !== "ready") {
    return markConfigurationFailure(id, configuration.kind === "incomplete" ? "TELEGRAM_CONFIGURATION_INCOMPLETE" : "TELEGRAM_CONFIGURATION_MISSING", client);
  }

  let canonicalOrigin: string;
  try {
    const configured = parsePublicEnv(env).NEXT_PUBLIC_SITE_URL;
    if (!configured) return markConfigurationFailure(id, "SITE_URL_CONFIGURATION_MISSING", client);
    const parsed = new URL(configured);
    if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || parsed.username || parsed.password
      || (env.VERCEL_ENV === "production" && parsed.protocol !== "https:")) {
      return markConfigurationFailure(id, "SITE_URL_CONFIGURATION_INVALID", client);
    }
    canonicalOrigin = parsed.origin;
  } catch {
    return markConfigurationFailure(id, "SITE_URL_CONFIGURATION_INVALID", client);
  }

  const claimed = await client.$transaction(async (transaction) => {
    const stale = await transaction.contactNotificationOutbox.updateMany({
      where: { id, status: ContactNotificationStatus.PROCESSING, leaseUntil: { lte: now } },
      data: {
        status: ContactNotificationStatus.OUTCOME_UNKNOWN,
        leaseUntil: null,
        lastErrorCode: "TELEGRAM_NETWORK_OUTCOME_UNKNOWN",
        updatedAt: now,
      },
    });
    if (stale.count > 0) return { kind: "stale" as const };

    // attemptCount is a monotonic per-outbox generation (bounded by the attempt cap).
    // Return the claimed generation so delayed workers cannot finalize a newer claim.
    const claim = await transaction.contactNotificationOutbox.updateMany({
      where: {
        id,
        status: { in: [ContactNotificationStatus.PENDING, ContactNotificationStatus.FAILED] },
        nextAttemptAt: { lte: now },
        attemptCount: { lt: TELEGRAM_NOTIFICATION_MAX_ATTEMPTS },
      },
      data: {
        status: ContactNotificationStatus.PROCESSING,
        attemptCount: { increment: 1 },
        lastAttemptAt: now,
        leaseUntil: new Date(now.getTime() + TELEGRAM_NOTIFICATION_LEASE_MS),
        lastErrorCode: null,
        updatedAt: now,
      },
    });
    if (claim.count !== 1) return { kind: "not-claimed" as const };

    const row = await transaction.contactNotificationOutbox.findUnique({
      where: { id },
      include: { contactMessage: { select: { name: true, email: true, inquiryType: true, message: true, createdAt: true } } },
    });
    return row ? { kind: "claimed" as const, row, attemptIdentity: row.attemptCount } : { kind: "missing" as const };
  });

  if (claimed.kind === "stale") return { status: ContactNotificationStatus.OUTCOME_UNKNOWN };
  if (claimed.kind === "not-claimed") {
    const existing = await client.contactNotificationOutbox.findUnique({ where: { id }, select: { status: true } });
    return { status: existing?.status ?? "NOT_FOUND" };
  }
  if (claimed.kind === "missing") return { status: "NOT_FOUND" };

  const result = await (options.send ?? sendTelegramMessage)(
    configuration.token,
    configuration.chatId,
    buildNotificationText(claimed.row.contactMessage, canonicalOrigin),
  );

  if (result.kind === "accepted") {
    const finalized = await client.contactNotificationOutbox.updateMany({
      where: { id, status: ContactNotificationStatus.PROCESSING, attemptCount: claimed.attemptIdentity },
      data: {
        status: ContactNotificationStatus.SENT,
        telegramMessageId: result.messageId,
        acceptedAt: now,
        leaseUntil: null,
        lastErrorCode: null,
        nextAttemptAt: now,
        updatedAt: now,
      },
    });
    if (finalized.count === 1) return { status: ContactNotificationStatus.SENT };
    return getCurrentNotificationStatus(client, id);
  }

  if (result.kind === "unknown") {
    const finalized = await client.contactNotificationOutbox.updateMany({
      where: { id, status: ContactNotificationStatus.PROCESSING, attemptCount: claimed.attemptIdentity },
      data: { status: ContactNotificationStatus.OUTCOME_UNKNOWN, leaseUntil: null, lastErrorCode: result.code, updatedAt: now },
    });
    if (finalized.count === 1) return { status: ContactNotificationStatus.OUTCOME_UNKNOWN };
    return getCurrentNotificationStatus(client, id);
  }

  const currentAttempt = claimed.row.attemptCount;
  const backoffMs = result.retryAfterSeconds
    ? result.retryAfterSeconds * 1000
    : Math.min(60_000 * (2 ** Math.max(0, currentAttempt - 1)), MAX_RETRY_DELAY_MS);
  const nextAttemptAt = result.retryable && currentAttempt < TELEGRAM_NOTIFICATION_MAX_ATTEMPTS
    ? new Date(now.getTime() + Math.min(backoffMs, MAX_RETRY_DELAY_MS))
    : now;
  const finalized = await client.contactNotificationOutbox.updateMany({
    where: { id, status: ContactNotificationStatus.PROCESSING, attemptCount: claimed.attemptIdentity },
    data: { status: ContactNotificationStatus.FAILED, nextAttemptAt, leaseUntil: null, lastErrorCode: result.code, updatedAt: now },
  });
  if (finalized.count === 1) return { status: ContactNotificationStatus.FAILED };
  return getCurrentNotificationStatus(client, id);
}

async function getCurrentNotificationStatus(
  client: Pick<PrismaClient, "contactNotificationOutbox">,
  id: string,
): Promise<ProcessResult> {
  const current = await client.contactNotificationOutbox.findUnique({ where: { id }, select: { status: true } });
  return { status: current?.status ?? "NOT_FOUND" };
}

export class ContactNotificationError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409) {
    super(message);
    this.name = "ContactNotificationError";
  }
}

export async function retryContactNotification(
  contactMessageId: string,
  confirmPossibleDuplicate: boolean,
  client: OutboxClient = getDb(),
  now = new Date(),
  processingOptions: Pick<NonNullable<Parameters<typeof processContactNotification>[1]>, "env" | "send"> & {
    confirmConfigurationCorrected?: boolean;
  } = {},
): Promise<ProcessResult> {
  if (!isValidContactMessageId(contactMessageId)) throw new ContactNotificationError("Invalid message ID.", 400);
  const row = await client.contactNotificationOutbox.findUnique({
    where: { contactMessageId_eventType: { contactMessageId, eventType: ContactNotificationEvent.OWNER_NEW_CONTACT } },
  });
  if (!row) throw new ContactNotificationError("Notification record not found.", 404);
  if (row.status === ContactNotificationStatus.SENT || row.status === ContactNotificationStatus.PROCESSING) {
    throw new ContactNotificationError("This notification cannot be retried now.", 409);
  }
  if (row.status === ContactNotificationStatus.OUTCOME_UNKNOWN) {
    if (!confirmPossibleDuplicate) throw new ContactNotificationError("Confirm that a duplicate notification may be sent.", 409);
    if (row.attemptCount >= TELEGRAM_NOTIFICATION_MAX_ATTEMPTS) {
      throw new ContactNotificationError("The notification attempt limit has been reached.", 409);
    }
    const released = await client.contactNotificationOutbox.updateMany({
      where: { id: row.id, status: ContactNotificationStatus.OUTCOME_UNKNOWN },
      data: { status: ContactNotificationStatus.PENDING, nextAttemptAt: now, lastErrorCode: null, leaseUntil: null, updatedAt: now },
    });
    if (released.count !== 1) throw new ContactNotificationError("Notification state changed. Refresh and try again.", 409);
  } else {
    if (row.attemptCount >= TELEGRAM_NOTIFICATION_MAX_ATTEMPTS) {
      throw new ContactNotificationError("The notification attempt limit has been reached.", 409);
    }
    const failureKind = getContactNotificationFailureKind(row.lastErrorCode);
    if (failureKind === "configuration" || failureKind === "permanent") {
      if (!processingOptions.confirmConfigurationCorrected) {
        throw new ContactNotificationError("Check and correct the Telegram configuration, then confirm before retrying.", 409);
      }
      const env = processingOptions.env ?? process.env;
      if (!hasValidCurrentNotificationConfiguration(env)) {
        throw new ContactNotificationError("Correct the Telegram and site URL configuration before retrying.", 409);
      }
    } else if (failureKind !== "transient" && row.status === ContactNotificationStatus.FAILED) {
      throw new ContactNotificationError("This notification failure is not eligible for automatic retry.", 409);
    } else if (row.nextAttemptAt > now) {
      throw new ContactNotificationError("This notification is not eligible for retry yet.", 409);
    }
  }
  const processOptions = { env: processingOptions.env, send: processingOptions.send };
  return processContactNotification(row.id, { client, now, ...processOptions });
}
