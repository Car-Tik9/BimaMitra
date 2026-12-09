ALTER TABLE "support_directory_entries"
ADD COLUMN "addresses" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "serviceCoverageNote" TEXT;
