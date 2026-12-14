import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import type { ContactSubmission } from "@/lib/contact/schema";

export const CONTACT_SUBMISSION_LIMIT = 3;
export const CONTACT_SUBMISSION_WINDOW_MS = 15 * 60 * 1000;

type ContactSubmissionClient = Pick<PrismaClient, "$transaction">;

export type ContactSubmissionResult = { status: "created" } | { status: "rate-limited" };

export async function submitContactMessage(
  input: ContactSubmission,
  client: ContactSubmissionClient = getDb(),
  now = new Date(),
): Promise<ContactSubmissionResult> {
  return client.$transaction(async (transaction) => {
    await transaction.$queryRaw(Prisma.sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${input.email}, 0))
    `);

    const createdAfter = new Date(now.getTime() - CONTACT_SUBMISSION_WINDOW_MS);
    const recentCount = await transaction.contactMessage.count({
      where: { email: input.email, createdAt: { gte: createdAfter } },
    });
    if (recentCount >= CONTACT_SUBMISSION_LIMIT) return { status: "rate-limited" };

    await transaction.contactMessage.create({
      data: {
        name: input.name,
        email: input.email,
        inquiryType: input.inquiryType,
        message: input.message,
      },
    });
    return { status: "created" };
  });
}
