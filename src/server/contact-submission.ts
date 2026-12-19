import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import type { ContactSubmission } from "@/lib/contact/schema";

export const CONTACT_SUBMISSION_LIMIT = 3;
export const CONTACT_SUBMISSION_WINDOW_MS = 15 * 60 * 1000;

type ContactSubmissionClient = Pick<PrismaClient, "$transaction">;

export type ContactPersistenceStage =
  | "client_initialization"
  | "transaction"
  | "advisory_lock"
  | "count_query"
  | "create_query"
  | "outbox_create"
  | "idempotency_lookup";

export class ContactPersistenceFailure extends Error {
  readonly stage: ContactPersistenceStage;
  readonly originalError: unknown;

  constructor(stage: ContactPersistenceStage, originalError: unknown) {
    super("Contact submission persistence failed.");
    this.name = "ContactPersistenceFailure";
    this.stage = stage;
    this.originalError = originalError;
  }
}

export type ContactSubmissionResult =
  | { status: "created"; contactMessageId: string; notificationId: string }
  | { status: "idempotency-conflict" }
  | { status: "rate-limited" };

export async function submitContactMessage(
  input: ContactSubmission,
  client?: ContactSubmissionClient,
  now = new Date(),
  submissionKey?: string,
): Promise<ContactSubmissionResult> {
  let persistenceClient: ContactSubmissionClient;
  try {
    persistenceClient = client ?? getDb();
  } catch (error) {
    throw new ContactPersistenceFailure("client_initialization", error);
  }

  let stage: ContactPersistenceStage = "transaction";
  try {
    return await persistenceClient.$transaction(async (transaction) => {
      stage = "advisory_lock";
      await transaction.$queryRaw(Prisma.sql`
        WITH lock_acquired AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${input.email}, 0))
        )
        SELECT 1::integer AS acquired
        FROM lock_acquired
      `);

      if (submissionKey) {
        stage = "advisory_lock";
        await transaction.$queryRaw(Prisma.sql`
          WITH lock_acquired AS MATERIALIZED (
            SELECT pg_advisory_xact_lock(hashtextextended(${`contact-submission:${submissionKey}`}, 0))
          )
          SELECT 1::integer AS acquired
          FROM lock_acquired
        `);

        stage = "idempotency_lookup";
        const existing = await transaction.contactMessage.findUnique({
          where: { submissionKey },
          select: {
            id: true,
            name: true,
            email: true,
            inquiryType: true,
            message: true,
            notifications: {
              where: { eventType: "OWNER_NEW_CONTACT" },
              take: 1,
              select: { id: true },
            },
          },
        });
        if (existing) {
          const sameSubmission = existing.name === input.name && existing.email === input.email
            && existing.inquiryType === input.inquiryType && existing.message === input.message;
          if (!sameSubmission) return { status: "idempotency-conflict" };
          const notification = existing.notifications[0];
          if (!notification) throw new Error("The persisted contact notification was not found.");
          return { status: "created", contactMessageId: existing.id, notificationId: notification.id };
        }
      }

      stage = "count_query";
      const createdAfter = new Date(now.getTime() - CONTACT_SUBMISSION_WINDOW_MS);
      const recentCount = await transaction.contactMessage.count({
        where: { email: input.email, createdAt: { gte: createdAfter } },
      });
      if (recentCount >= CONTACT_SUBMISSION_LIMIT) {
        stage = "transaction";
        return { status: "rate-limited" };
      }

      stage = "create_query";
      const message = await transaction.contactMessage.create({
        data: {
          name: input.name,
          email: input.email,
          inquiryType: input.inquiryType,
          message: input.message,
          ...(submissionKey ? { submissionKey } : {}),
        },
        select: { id: true },
      });
      stage = "outbox_create";
      const notification = await transaction.contactNotificationOutbox.create({
        data: { contactMessageId: message.id },
        select: { id: true },
      });
      stage = "transaction";
      return { status: "created", contactMessageId: message.id, notificationId: notification.id };
    });
  } catch (error) {
    if (error instanceof ContactPersistenceFailure) throw error;
    throw new ContactPersistenceFailure(stage, error);
  }
}
