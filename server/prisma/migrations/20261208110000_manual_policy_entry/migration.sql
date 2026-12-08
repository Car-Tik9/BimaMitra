-- CreateEnum
CREATE TYPE "PolicyStatus" AS ENUM ('DRAFT', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "PolicyInputMethod" AS ENUM ('MANUAL', 'OCR');

-- CreateEnum
CREATE TYPE "PremiumFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY', 'ONE_TIME', 'OTHER');

-- AlterTable: add manual policy fields
ALTER TABLE "policy_documents"
  ADD COLUMN "status" "PolicyStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "inputMethod" "PolicyInputMethod" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "insurerName" TEXT,
  ADD COLUMN "policyNumber" TEXT,
  ADD COLUMN "policyholderName" TEXT,
  ADD COLUMN "startDate" DATE,
  ADD COLUMN "expiryDate" DATE,
  ADD COLUMN "sumInsured" DECIMAL(14, 2),
  ADD COLUMN "premiumAmount" DECIMAL(14, 2),
  ADD COLUMN "premiumFrequency" "PremiumFrequency",
  ADD COLUMN "nomineeName" TEXT,
  ADD COLUMN "categoryDetails" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "fieldSources" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Make document columns optional; null processingStatus means no attached document
ALTER TABLE "policy_documents"
  ALTER COLUMN "originalFilename" DROP NOT NULL,
  ALTER COLUMN "storageKey" DROP NOT NULL,
  ALTER COLUMN "mimeType" DROP NOT NULL,
  ALTER COLUMN "fileSize" DROP NOT NULL,
  ALTER COLUMN "processingStatus" DROP NOT NULL,
  ALTER COLUMN "processingStatus" DROP DEFAULT,
  ALTER COLUMN "uploadedAt" DROP NOT NULL,
  ALTER COLUMN "uploadedAt" DROP DEFAULT;

-- Existing uploaded documents remain usable
UPDATE "policy_documents"
SET
  "status" = 'CONFIRMED',
  "inputMethod" = 'MANUAL',
  "fieldSources" = '{"insuranceType":"MANUAL"}'::jsonb,
  "uploadedAt" = COALESCE("uploadedAt", CURRENT_TIMESTAMP),
  "createdAt" = COALESCE("uploadedAt", CURRENT_TIMESTAMP),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "storageKey" IS NOT NULL;

-- DropIndex / CreateIndex
DROP INDEX IF EXISTS "policy_documents_userId_uploadedAt_idx";
CREATE INDEX "policy_documents_userId_createdAt_idx" ON "policy_documents"("userId", "createdAt");
CREATE INDEX "policy_documents_userId_status_idx" ON "policy_documents"("userId", "status");
