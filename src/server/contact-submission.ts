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
  | "create_query";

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

export type ContactSubmissionResult = { status: "created" } | { status: "rate-limited" };

export async function submitContactMessage(
  input: ContactSubmission,
  client?: ContactSubmissionClient,
  now = new Date(),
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
      await transaction.contactMessage.create({
        data: {
          name: input.name,
          email: input.email,
          inquiryType: input.inquiryType,
          message: input.message,
        },
      });
      stage = "transaction";
      return { status: "created" };
    });
  } catch (error) {
    if (error instanceof ContactPersistenceFailure) throw error;
    throw new ContactPersistenceFailure(stage, error);
  }
}
