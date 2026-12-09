-- AlterEnum Role
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ADMIN';

-- AlterEnum OtpPurpose
ALTER TYPE "OtpPurpose" ADD VALUE IF NOT EXISTS 'ADMIN_LOGIN';

-- CreateEnum AssignmentType
DO $$ BEGIN
  CREATE TYPE "AssignmentType" AS ENUM ('ASSISTED_REGISTRATION', 'GEOGRAPHICAL', 'MANUAL');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Drop old unique pair constraint/index so assignment history can retain rows
ALTER TABLE "family_worker_assignments" DROP CONSTRAINT IF EXISTS "family_worker_assignments_familyId_fieldWorkerId_key";
DROP INDEX IF EXISTS "family_worker_assignments_familyId_fieldWorkerId_key";

-- Extend FamilyWorkerAssignment
ALTER TABLE "family_worker_assignments"
  ADD COLUMN IF NOT EXISTS "assignedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "assignmentType" "AssignmentType" NOT NULL DEFAULT 'ASSISTED_REGISTRATION',
  ADD COLUMN IF NOT EXISTS "endedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- One ACTIVE primary assignment per family
CREATE UNIQUE INDEX IF NOT EXISTS "family_worker_assignments_one_active_per_family"
  ON "family_worker_assignments" ("familyId")
  WHERE "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "family_worker_assignments_assignedBy_idx"
  ON "family_worker_assignments"("assignedBy");

CREATE INDEX IF NOT EXISTS "family_worker_assignments_assignmentType_status_idx"
  ON "family_worker_assignments"("assignmentType", "status");

ALTER TABLE "family_worker_assignments"
  DROP CONSTRAINT IF EXISTS "family_worker_assignments_assignedBy_fkey";

ALTER TABLE "family_worker_assignments"
  ADD CONSTRAINT "family_worker_assignments_assignedBy_fkey"
  FOREIGN KEY ("assignedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Field worker service areas
CREATE TABLE IF NOT EXISTS "field_worker_service_areas" (
  "id" TEXT NOT NULL,
  "fieldWorkerId" TEXT NOT NULL,
  "stateName" TEXT NOT NULL,
  "district" TEXT,
  "mandal" TEXT,
  "village" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "field_worker_service_areas_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "field_worker_service_areas_fieldWorkerId_idx"
  ON "field_worker_service_areas"("fieldWorkerId");

CREATE INDEX IF NOT EXISTS "field_worker_service_areas_stateName_district_idx"
  ON "field_worker_service_areas"("stateName", "district");

CREATE INDEX IF NOT EXISTS "field_worker_service_areas_stateName_district_village_idx"
  ON "field_worker_service_areas"("stateName", "district", "village");

ALTER TABLE "field_worker_service_areas"
  DROP CONSTRAINT IF EXISTS "field_worker_service_areas_fieldWorkerId_fkey";

ALTER TABLE "field_worker_service_areas"
  ADD CONSTRAINT "field_worker_service_areas_fieldWorkerId_fkey"
  FOREIGN KEY ("fieldWorkerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
