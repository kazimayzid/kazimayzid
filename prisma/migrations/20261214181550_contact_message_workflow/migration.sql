/*
  Warnings:

  - You are about to alter the column `fullName` on the `contact_messages` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(100)`.
  - You are about to alter the column `email` on the `contact_messages` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(254)`.
  - You are about to alter the column `message` on the `contact_messages` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(5000)`.

*/
-- CreateEnum
CREATE TYPE "contact_inquiry_type" AS ENUM ('JOB_OPPORTUNITY', 'FREELANCE_PROJECT', 'COLLABORATION', 'GENERAL_INQUIRY', 'OTHER');

-- AlterTable
ALTER TABLE "contact_messages" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "inquiryType" "contact_inquiry_type" NOT NULL DEFAULT 'GENERAL_INQUIRY',
ADD COLUMN     "readAt" TIMESTAMP(3),
ADD COLUMN     "repliedAt" TIMESTAMP(3),
ALTER COLUMN "fullName" SET DATA TYPE VARCHAR(100),
ALTER COLUMN "email" SET DATA TYPE VARCHAR(254),
ALTER COLUMN "message" SET DATA TYPE VARCHAR(5000);

-- CreateIndex
CREATE INDEX "contact_messages_email_createdAt_idx" ON "contact_messages"("email", "createdAt");
