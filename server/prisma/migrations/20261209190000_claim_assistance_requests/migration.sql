-- Notification types for claim assistance
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CLAIM_ASSISTANCE_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CLAIM_ASSISTANCE_MESSAGE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CLAIM_ASSISTANCE_STATUS';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CLAIM_ASSISTANCE_UNASSIGNED';

DO $$ BEGIN
  CREATE TYPE "ClaimAssistanceRequestType" AS ENUM (
    'UNDERSTAND_REQUIREMENTS',
    'IDENTIFY_POLICY',
    'COMPLETE_INCIDENT_DETAILS',
    'UNDERSTAND_DOCUMENTS',
    'HELP_UPLOADING_DOCUMENTS',
    'GENERAL_CLAIM_ASSISTANCE',
    'MISSING_DOCUMENTS',
    'ADDITIONAL_INCIDENT_DETAILS',
    'POLICY_INFORMATION',
    'INSURED_PERSON_CONFIRMATION',
    'DOCUMENT_CLARIFICATION',
    'REVIEW_ENTERED_DETAILS',
    'OTHER_INFORMATION'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ClaimAssistanceStatus" AS ENUM (
    'REQUESTED',
    'ACCEPTED',
    'IN_PROGRESS',
    'WAITING_FOR_INDIVIDUAL',
    'WAITING_FOR_FIELD_WORKER',
    'RESPONDED',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Claim reference on preparations
ALTER TABLE "claim_preparations" ADD COLUMN IF NOT EXISTS "claimReference" TEXT;
UPDATE "claim_preparations"
SET "claimReference" = 'CLM-' || LPAD((ROW_NUMBER() OVER (ORDER BY "createdAt"))::text, 4, '0')
WHERE "claimReference" IS NULL;
ALTER TABLE "claim_preparations" ALTER COLUMN "claimReference" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "claim_preparations_claimReference_key" ON "claim_preparations"("claimReference");

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "claimPreparationId" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "assistanceRequestId" TEXT;

CREATE TABLE IF NOT EXISTS "claim_assistance_requests" (
  "id" TEXT NOT NULL,
  "claimPreparationId" TEXT NOT NULL,
  "individualId" TEXT NOT NULL,
  "requesterId" TEXT NOT NULL,
  "recipientId" TEXT,
  "requesterRole" "Role" NOT NULL,
  "recipientRole" "Role",
  "requestType" "ClaimAssistanceRequestType" NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "ClaimAssistanceStatus" NOT NULL DEFAULT 'REQUESTED',
  "dueAt" TIMESTAMP(3),
  "checklistItemId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "claim_assistance_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "claim_assistance_requests_claimPreparationId_status_idx"
  ON "claim_assistance_requests"("claimPreparationId", "status");
CREATE INDEX IF NOT EXISTS "claim_assistance_requests_individualId_status_idx"
  ON "claim_assistance_requests"("individualId", "status");
CREATE INDEX IF NOT EXISTS "claim_assistance_requests_recipientId_status_idx"
  ON "claim_assistance_requests"("recipientId", "status");
CREATE INDEX IF NOT EXISTS "claim_assistance_requests_requesterId_createdAt_idx"
  ON "claim_assistance_requests"("requesterId", "createdAt");

ALTER TABLE "claim_assistance_requests"
  DROP CONSTRAINT IF EXISTS "claim_assistance_requests_claimPreparationId_fkey";
ALTER TABLE "claim_assistance_requests"
  ADD CONSTRAINT "claim_assistance_requests_claimPreparationId_fkey"
  FOREIGN KEY ("claimPreparationId") REFERENCES "claim_preparations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "claim_assistance_requests"
  DROP CONSTRAINT IF EXISTS "claim_assistance_requests_individualId_fkey";
ALTER TABLE "claim_assistance_requests"
  ADD CONSTRAINT "claim_assistance_requests_individualId_fkey"
  FOREIGN KEY ("individualId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "claim_assistance_requests"
  DROP CONSTRAINT IF EXISTS "claim_assistance_requests_requesterId_fkey";
ALTER TABLE "claim_assistance_requests"
  ADD CONSTRAINT "claim_assistance_requests_requesterId_fkey"
  FOREIGN KEY ("requesterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "claim_assistance_requests"
  DROP CONSTRAINT IF EXISTS "claim_assistance_requests_recipientId_fkey";
ALTER TABLE "claim_assistance_requests"
  ADD CONSTRAINT "claim_assistance_requests_recipientId_fkey"
  FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "claim_assistance_messages" (
  "id" TEXT NOT NULL,
  "assistanceRequestId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "attachmentDocumentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "claim_assistance_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "claim_assistance_messages_assistanceRequestId_createdAt_idx"
  ON "claim_assistance_messages"("assistanceRequestId", "createdAt");
ALTER TABLE "claim_assistance_messages"
  DROP CONSTRAINT IF EXISTS "claim_assistance_messages_assistanceRequestId_fkey";
ALTER TABLE "claim_assistance_messages"
  ADD CONSTRAINT "claim_assistance_messages_assistanceRequestId_fkey"
  FOREIGN KEY ("assistanceRequestId") REFERENCES "claim_assistance_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "claim_assistance_messages"
  DROP CONSTRAINT IF EXISTS "claim_assistance_messages_senderId_fkey";
ALTER TABLE "claim_assistance_messages"
  ADD CONSTRAINT "claim_assistance_messages_senderId_fkey"
  FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "claim_assistance_status_history" (
  "id" TEXT NOT NULL,
  "assistanceRequestId" TEXT NOT NULL,
  "fromStatus" "ClaimAssistanceStatus",
  "toStatus" "ClaimAssistanceStatus" NOT NULL,
  "actorId" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "claim_assistance_status_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "claim_assistance_status_history_assistanceRequestId_createdAt_idx"
  ON "claim_assistance_status_history"("assistanceRequestId", "createdAt");
ALTER TABLE "claim_assistance_status_history"
  DROP CONSTRAINT IF EXISTS "claim_assistance_status_history_assistanceRequestId_fkey";
ALTER TABLE "claim_assistance_status_history"
  ADD CONSTRAINT "claim_assistance_status_history_assistanceRequestId_fkey"
  FOREIGN KEY ("assistanceRequestId") REFERENCES "claim_assistance_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "claim_assistance_status_history"
  DROP CONSTRAINT IF EXISTS "claim_assistance_status_history_actorId_fkey";
ALTER TABLE "claim_assistance_status_history"
  ADD CONSTRAINT "claim_assistance_status_history_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications"
  DROP CONSTRAINT IF EXISTS "notifications_claimPreparationId_fkey";
ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_claimPreparationId_fkey"
  FOREIGN KEY ("claimPreparationId") REFERENCES "claim_preparations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notifications"
  DROP CONSTRAINT IF EXISTS "notifications_assistanceRequestId_fkey";
ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_assistanceRequestId_fkey"
  FOREIGN KEY ("assistanceRequestId") REFERENCES "claim_assistance_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "notifications_assistanceRequestId_idx" ON "notifications"("assistanceRequestId");
