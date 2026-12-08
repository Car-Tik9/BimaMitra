-- CreateEnum
CREATE TYPE "PolicyLifecycleStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'SUSPENDED', 'INACTIVE');
CREATE TYPE "ReminderType" AS ENUM ('THIRTY_DAYS', 'FIFTEEN_DAYS', 'SEVEN_DAYS', 'EXPIRY_DAY');
CREATE TYPE "ReminderStatus" AS ENUM ('PENDING', 'PROCESSED', 'CANCELLED', 'FAILED');
CREATE TYPE "NotificationType" AS ENUM ('RENEWAL_30', 'RENEWAL_15', 'RENEWAL_7', 'RENEWAL_EXPIRY');

-- AlterTable
ALTER TABLE "policy_documents" ADD COLUMN "lifecycleStatus" "PolicyLifecycleStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "policy_documents" ADD COLUMN "renewable" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "policy_documents_expiryDate_lifecycleStatus_idx" ON "policy_documents"("expiryDate", "lifecycleStatus");

-- CreateTable
CREATE TABLE "policy_reminders" (
    "id" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "reminderType" "ReminderType" NOT NULL,
    "scheduledDate" DATE NOT NULL,
    "status" "ReminderStatus" NOT NULL DEFAULT 'PENDING',
    "notificationCreatedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "policy_reminders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "policy_reminders_policyId_reminderType_key" ON "policy_reminders"("policyId", "reminderType");
CREATE INDEX "policy_reminders_status_scheduledDate_idx" ON "policy_reminders"("status", "scheduledDate");
CREATE INDEX "policy_reminders_familyId_scheduledDate_idx" ON "policy_reminders"("familyId", "scheduledDate");

ALTER TABLE "policy_reminders" ADD CONSTRAINT "policy_reminders_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "policy_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "policy_reminders" ADD CONSTRAINT "policy_reminders_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "policyId" TEXT,
    "reminderId" TEXT,
    "notificationType" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notifications_reminderId_key" ON "notifications"("reminderId");
CREATE INDEX "notifications_userId_isRead_createdAt_idx" ON "notifications"("userId", "isRead", "createdAt");
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "policy_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "policy_reminders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
