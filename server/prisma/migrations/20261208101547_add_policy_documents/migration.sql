-- CreateEnum
CREATE TYPE "InsuranceType" AS ENUM ('HEALTH', 'LIFE', 'MOTOR', 'CROP', 'LIVESTOCK', 'OTHER');

-- CreateEnum
CREATE TYPE "PolicyProcessingStatus" AS ENUM ('UPLOADED');

-- CreateTable
CREATE TABLE "policy_documents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "insuranceType" "InsuranceType" NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "processingStatus" "PolicyProcessingStatus" NOT NULL DEFAULT 'UPLOADED',
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "policy_documents_storageKey_key" ON "policy_documents"("storageKey");

-- CreateIndex
CREATE INDEX "policy_documents_userId_uploadedAt_idx" ON "policy_documents"("userId", "uploadedAt");

-- AddForeignKey
ALTER TABLE "policy_documents" ADD CONSTRAINT "policy_documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
