CREATE TYPE "DirectoryEntryType" AS ENUM ('GOVERNMENT_SCHEME', 'NGO');

CREATE TABLE "support_directory_entries" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "DirectoryEntryType" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "whoCanUse" TEXT NOT NULL,
    "services" TEXT[] NOT NULL,
    "serviceAreas" TEXT[] NOT NULL,
    "category" TEXT NOT NULL,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "website" TEXT,
    "applicationUrl" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "sourceCheckedAt" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "support_directory_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "support_directory_entries_slug_key" ON "support_directory_entries"("slug");
CREATE INDEX "support_directory_entries_type_category_idx" ON "support_directory_entries"("type", "category");
CREATE INDEX "support_directory_entries_name_idx" ON "support_directory_entries"("name");
