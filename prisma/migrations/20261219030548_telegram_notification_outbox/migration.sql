/*
  Warnings:

  - A unique constraint covering the columns `[submissionKey]` on the table `contact_messages` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "contact_notification_event" AS ENUM ('OWNER_NEW_CONTACT');

-- CreateEnum
CREATE TYPE "contact_notification_status" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'OUTCOME_UNKNOWN');

-- AlterTable
ALTER TABLE "contact_messages" ADD COLUMN     "submissionKey" VARCHAR(100);

-- CreateTable
CREATE TABLE "contact_notification_outbox" (
    "id" TEXT NOT NULL,
    "contactMessageId" TEXT NOT NULL,
    "eventType" "contact_notification_event" NOT NULL DEFAULT 'OWNER_NEW_CONTACT',
    "status" "contact_notification_status" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMP(3),
    "leaseUntil" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "telegramMessageId" INTEGER,
    "lastErrorCode" VARCHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contact_notification_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_notification_outbox_status_nextAttemptAt_idx" ON "contact_notification_outbox"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "contact_notification_outbox_contactMessageId_idx" ON "contact_notification_outbox"("contactMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_notification_outbox_contactMessageId_eventType_key" ON "contact_notification_outbox"("contactMessageId", "eventType");

-- CreateIndex
CREATE UNIQUE INDEX "contact_messages_submissionKey_key" ON "contact_messages"("submissionKey");

-- AddForeignKey
ALTER TABLE "contact_notification_outbox" ADD CONSTRAINT "contact_notification_outbox_contactMessageId_fkey" FOREIGN KEY ("contactMessageId") REFERENCES "contact_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
