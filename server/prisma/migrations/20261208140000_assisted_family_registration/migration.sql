-- AlterEnum PreferredLanguage
ALTER TYPE "PreferredLanguage" ADD VALUE IF NOT EXISTS 'HI';

-- AlterEnum OtpPurpose
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'ASSISTED_FAMILY_REGISTER';
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'ASSISTED_FAMILY_ACCESS';

-- AlterEnum ConsentPurpose
ALTER TYPE "ConsentPurpose" ADD VALUE IF NOT EXISTS 'REGISTRATION';

-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "createdByFieldWorkerId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "users_createdByFieldWorkerId_idx" ON "users"("createdByFieldWorkerId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_createdByFieldWorkerId_fkey'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_createdByFieldWorkerId_fkey"
      FOREIGN KEY ("createdByFieldWorkerId") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
