-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ConsentPurpose" AS ENUM ('POLICY_ASSISTANCE', 'CLAIM_PREPARATION', 'GENERAL_ASSISTANCE');

-- CreateEnum
CREATE TYPE "AssistanceType" AS ENUM ('FIND_FAMILY', 'POLICY_MANAGEMENT', 'CLAIM_PREPARATION', 'FOLLOW_UP', 'OTHER');

-- CreateEnum
CREATE TYPE "AssistanceStatus" AS ENUM ('ACTIVE', 'PENDING_FOLLOW_UP', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "IncidentType" AS ENUM ('ILLNESS_HOSPITALISATION', 'ACCIDENT', 'CROP_LOSS', 'LIVESTOCK_LOSS', 'DEATH_OF_EARNING_MEMBER');

-- CreateEnum
CREATE TYPE "ClaimPreparationStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'DOCUMENTS_PENDING', 'READY_FOR_FAMILY_REVIEW', 'READY_FOR_EXTERNAL_SUBMISSION', 'CLOSED');

-- CreateEnum
CREATE TYPE "ChecklistItemStatus" AS ENUM ('AVAILABLE', 'MISSING', 'NOT_APPLICABLE', 'TO_BE_COLLECTED');

-- CreateEnum
CREATE TYPE "FollowUpPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "policy_documents" ADD COLUMN     "assistedByWorkerId" TEXT,
ADD COLUMN     "pendingFamilyConfirm" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "family_worker_assignments" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "fieldWorkerId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "family_worker_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_access_consents" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "fieldWorkerId" TEXT NOT NULL,
    "consentPurpose" "ConsentPurpose" NOT NULL DEFAULT 'GENERAL_ASSISTANCE',
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "status" "ConsentStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "family_access_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistance_sessions" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "fieldWorkerId" TEXT NOT NULL,
    "assistanceType" "AssistanceType" NOT NULL,
    "status" "AssistanceStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_preparations" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "policyId" TEXT,
    "fieldWorkerId" TEXT,
    "assistanceSessionId" TEXT,
    "incidentType" "IncidentType" NOT NULL,
    "incidentDate" DATE,
    "incidentLocation" TEXT,
    "affectedPersonOrProperty" TEXT,
    "incidentDescription" TEXT,
    "preparationStatus" "ClaimPreparationStatus" NOT NULL DEFAULT 'DRAFT',
    "familyConfirmedAt" TIMESTAMP(3),
    "clientRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "claim_preparations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_document_checklist" (
    "id" TEXT NOT NULL,
    "claimPreparationId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "requirementSource" TEXT NOT NULL DEFAULT 'SCHEME',
    "status" "ChecklistItemStatus" NOT NULL DEFAULT 'TO_BE_COLLECTED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "claim_document_checklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_supporting_documents" (
    "id" TEXT NOT NULL,
    "claimPreparationId" TEXT NOT NULL,
    "checklistItemId" TEXT,
    "originalFilename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "uploadedByRole" "Role" NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_supporting_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "fieldWorkerId" TEXT NOT NULL,
    "assistanceSessionId" TEXT,
    "description" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "priority" "FollowUpPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "FollowUpStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assisted_action_audit_logs" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "fieldWorkerId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assisted_action_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "family_worker_assignments_fieldWorkerId_status_idx" ON "family_worker_assignments"("fieldWorkerId", "status");

-- CreateIndex
CREATE INDEX "family_worker_assignments_familyId_status_idx" ON "family_worker_assignments"("familyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "family_worker_assignments_familyId_fieldWorkerId_key" ON "family_worker_assignments"("familyId", "fieldWorkerId");

-- CreateIndex
CREATE INDEX "family_access_consents_familyId_fieldWorkerId_status_idx" ON "family_access_consents"("familyId", "fieldWorkerId", "status");

-- CreateIndex
CREATE INDEX "family_access_consents_fieldWorkerId_status_expiresAt_idx" ON "family_access_consents"("fieldWorkerId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "assistance_sessions_fieldWorkerId_status_lastActivityAt_idx" ON "assistance_sessions"("fieldWorkerId", "status", "lastActivityAt");

-- CreateIndex
CREATE INDEX "assistance_sessions_familyId_lastActivityAt_idx" ON "assistance_sessions"("familyId", "lastActivityAt");

-- CreateIndex
CREATE UNIQUE INDEX "claim_preparations_clientRequestId_key" ON "claim_preparations"("clientRequestId");

-- CreateIndex
CREATE INDEX "claim_preparations_familyId_updatedAt_idx" ON "claim_preparations"("familyId", "updatedAt");

-- CreateIndex
CREATE INDEX "claim_preparations_fieldWorkerId_updatedAt_idx" ON "claim_preparations"("fieldWorkerId", "updatedAt");

-- CreateIndex
CREATE INDEX "claim_document_checklist_claimPreparationId_idx" ON "claim_document_checklist"("claimPreparationId");

-- CreateIndex
CREATE UNIQUE INDEX "claim_supporting_documents_storageKey_key" ON "claim_supporting_documents"("storageKey");

-- CreateIndex
CREATE INDEX "claim_supporting_documents_claimPreparationId_idx" ON "claim_supporting_documents"("claimPreparationId");

-- CreateIndex
CREATE INDEX "follow_ups_fieldWorkerId_status_dueDate_idx" ON "follow_ups"("fieldWorkerId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "follow_ups_familyId_status_idx" ON "follow_ups"("familyId", "status");

-- CreateIndex
CREATE INDEX "assisted_action_audit_logs_familyId_timestamp_idx" ON "assisted_action_audit_logs"("familyId", "timestamp");

-- CreateIndex
CREATE INDEX "assisted_action_audit_logs_fieldWorkerId_timestamp_idx" ON "assisted_action_audit_logs"("fieldWorkerId", "timestamp");

-- AddForeignKey
ALTER TABLE "policy_documents" ADD CONSTRAINT "policy_documents_assistedByWorkerId_fkey" FOREIGN KEY ("assistedByWorkerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_worker_assignments" ADD CONSTRAINT "family_worker_assignments_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_worker_assignments" ADD CONSTRAINT "family_worker_assignments_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_access_consents" ADD CONSTRAINT "family_access_consents_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_access_consents" ADD CONSTRAINT "family_access_consents_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_sessions" ADD CONSTRAINT "assistance_sessions_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_sessions" ADD CONSTRAINT "assistance_sessions_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_preparations" ADD CONSTRAINT "claim_preparations_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_preparations" ADD CONSTRAINT "claim_preparations_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "policy_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_preparations" ADD CONSTRAINT "claim_preparations_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_preparations" ADD CONSTRAINT "claim_preparations_assistanceSessionId_fkey" FOREIGN KEY ("assistanceSessionId") REFERENCES "assistance_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_document_checklist" ADD CONSTRAINT "claim_document_checklist_claimPreparationId_fkey" FOREIGN KEY ("claimPreparationId") REFERENCES "claim_preparations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_supporting_documents" ADD CONSTRAINT "claim_supporting_documents_claimPreparationId_fkey" FOREIGN KEY ("claimPreparationId") REFERENCES "claim_preparations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_supporting_documents" ADD CONSTRAINT "claim_supporting_documents_checklistItemId_fkey" FOREIGN KEY ("checklistItemId") REFERENCES "claim_document_checklist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_assistanceSessionId_fkey" FOREIGN KEY ("assistanceSessionId") REFERENCES "assistance_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assisted_action_audit_logs" ADD CONSTRAINT "assisted_action_audit_logs_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assisted_action_audit_logs" ADD CONSTRAINT "assisted_action_audit_logs_fieldWorkerId_fkey" FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
