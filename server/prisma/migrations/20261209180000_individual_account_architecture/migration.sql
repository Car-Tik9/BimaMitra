-- Role: FAMILY → INDIVIDUAL (preserve users)
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'INDIVIDUAL';

-- AccountStatus
DO $$ BEGIN
  CREATE TYPE "AccountStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';
UPDATE "users" SET "accountStatus" = 'ACTIVE' WHERE "authorised" = true;
UPDATE "users" SET "accountStatus" = 'SUSPENDED' WHERE "authorised" = false AND "accountStatus" = 'ACTIVE';

-- Migrate FAMILY role values after INDIVIDUAL exists (separate from enum rename for safety)
UPDATE "users" SET "role" = 'INDIVIDUAL' WHERE "role"::text = 'FAMILY';
UPDATE "claim_supporting_documents" SET "uploadedByRole" = 'INDIVIDUAL' WHERE "uploadedByRole"::text = 'FAMILY';

-- OtpPurpose new values
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'LOGIN';
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'INDIVIDUAL_REGISTER';
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'ASSISTED_INDIVIDUAL_REGISTER';
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'ASSISTED_INDIVIDUAL_ACCESS';

-- AssistanceType / ClaimPreparationStatus new values
ALTER TYPE "AssistanceType" ADD VALUE IF NOT EXISTS 'FIND_INDIVIDUAL';
ALTER TYPE "ClaimPreparationStatus" ADD VALUE IF NOT EXISTS 'READY_FOR_INDIVIDUAL_REVIEW';

UPDATE "assistance_sessions" SET "assistanceType" = 'FIND_INDIVIDUAL' WHERE "assistanceType"::text = 'FIND_FAMILY';
UPDATE "claim_preparations" SET "preparationStatus" = 'READY_FOR_INDIVIDUAL_REVIEW' WHERE "preparationStatus"::text = 'READY_FOR_FAMILY_REVIEW';

-- Policy document confirm flag
ALTER TABLE "policy_documents" ADD COLUMN IF NOT EXISTS "pendingIndividualConfirm" BOOLEAN NOT NULL DEFAULT false;
UPDATE "policy_documents" SET "pendingIndividualConfirm" = "pendingFamilyConfirm" WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_name = 'policy_documents' AND column_name = 'pendingFamilyConfirm'
);
ALTER TABLE "policy_documents" DROP COLUMN IF EXISTS "pendingFamilyConfirm";

-- Rename assignment table + column
ALTER TABLE IF EXISTS "family_worker_assignments" RENAME TO "individual_field_worker_assignments";
ALTER TABLE "individual_field_worker_assignments" RENAME COLUMN "familyId" TO "individualId";

DROP INDEX IF EXISTS "family_worker_assignments_one_active_per_family";
DROP INDEX IF EXISTS "family_worker_assignments_fieldWorkerId_status_idx";
DROP INDEX IF EXISTS "family_worker_assignments_familyId_status_idx";
DROP INDEX IF EXISTS "family_worker_assignments_assignedBy_idx";
DROP INDEX IF EXISTS "family_worker_assignments_assignmentType_status_idx";

CREATE UNIQUE INDEX IF NOT EXISTS "individual_field_worker_assignments_one_active_per_individual"
  ON "individual_field_worker_assignments" ("individualId") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "individual_field_worker_assignments_fieldWorkerId_status_idx"
  ON "individual_field_worker_assignments"("fieldWorkerId", "status");
CREATE INDEX IF NOT EXISTS "individual_field_worker_assignments_individualId_status_idx"
  ON "individual_field_worker_assignments"("individualId", "status");
CREATE INDEX IF NOT EXISTS "individual_field_worker_assignments_assignedBy_idx"
  ON "individual_field_worker_assignments"("assignedBy");
CREATE INDEX IF NOT EXISTS "individual_field_worker_assignments_assignmentType_status_idx"
  ON "individual_field_worker_assignments"("assignmentType", "status");

-- Consent table
ALTER TABLE IF EXISTS "family_access_consents" RENAME TO "individual_access_consents";
ALTER TABLE "individual_access_consents" RENAME COLUMN "familyId" TO "individualId";
DROP INDEX IF EXISTS "family_access_consents_familyId_fieldWorkerId_status_idx";
DROP INDEX IF EXISTS "family_access_consents_fieldWorkerId_status_expiresAt_idx";
CREATE INDEX IF NOT EXISTS "individual_access_consents_individualId_fieldWorkerId_status_idx"
  ON "individual_access_consents"("individualId", "fieldWorkerId", "status");
CREATE INDEX IF NOT EXISTS "individual_access_consents_fieldWorkerId_status_expiresAt_idx"
  ON "individual_access_consents"("fieldWorkerId", "status", "expiresAt");

-- Policy reminders
ALTER TABLE "policy_reminders" RENAME COLUMN "familyId" TO "individualId";
DROP INDEX IF EXISTS "policy_reminders_familyId_scheduledDate_idx";
CREATE INDEX IF NOT EXISTS "policy_reminders_individualId_scheduledDate_idx"
  ON "policy_reminders"("individualId", "scheduledDate");

-- Assistance sessions
ALTER TABLE "assistance_sessions" RENAME COLUMN "familyId" TO "individualId";
DROP INDEX IF EXISTS "assistance_sessions_familyId_lastActivityAt_idx";
CREATE INDEX IF NOT EXISTS "assistance_sessions_individualId_lastActivityAt_idx"
  ON "assistance_sessions"("individualId", "lastActivityAt");

-- Claim preparations
ALTER TABLE "claim_preparations" RENAME COLUMN "familyId" TO "individualId";
ALTER TABLE "claim_preparations" ADD COLUMN IF NOT EXISTS "individualConfirmedAt" TIMESTAMP(3);
UPDATE "claim_preparations" SET "individualConfirmedAt" = "familyConfirmedAt" WHERE "familyConfirmedAt" IS NOT NULL;
ALTER TABLE "claim_preparations" DROP COLUMN IF EXISTS "familyConfirmedAt";
DROP INDEX IF EXISTS "claim_preparations_familyId_updatedAt_idx";
CREATE INDEX IF NOT EXISTS "claim_preparations_individualId_updatedAt_idx"
  ON "claim_preparations"("individualId", "updatedAt");

-- Follow-ups
ALTER TABLE "follow_ups" RENAME COLUMN "familyId" TO "individualId";
DROP INDEX IF EXISTS "follow_ups_familyId_status_idx";
CREATE INDEX IF NOT EXISTS "follow_ups_individualId_status_idx"
  ON "follow_ups"("individualId", "status");

-- Audit logs
ALTER TABLE "assisted_action_audit_logs" RENAME COLUMN "familyId" TO "individualId";
DROP INDEX IF EXISTS "assisted_action_audit_logs_familyId_timestamp_idx";
CREATE INDEX IF NOT EXISTS "assisted_action_audit_logs_individualId_timestamp_idx"
  ON "assisted_action_audit_logs"("individualId", "timestamp");

CREATE INDEX IF NOT EXISTS "users_role_accountStatus_idx" ON "users"("role", "accountStatus");
