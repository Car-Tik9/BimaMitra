ALTER TABLE "support_directory_entries"
ADD COLUMN "externalId" TEXT,
ADD COLUMN "externalIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "registrationNumber" TEXT,
ADD COLUMN "address" TEXT,
ADD COLUMN "pincode" TEXT,
ADD COLUMN "stateName" TEXT,
ADD COLUMN "district" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "primaryPurpose" TEXT,
ADD COLUMN "mobileNumbers" JSONB,
ADD COLUMN "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "activities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "beneficiaries" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "supportServices" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "operationalAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "sourceUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "farmerSupport" BOOLEAN,
ADD COLUMN "financialAssistance" BOOLEAN,
ADD COLUMN "governmentSchemeSupport" BOOLEAN,
ADD COLUMN "insuranceSupport" BOOLEAN,
ADD COLUMN "verificationStatus" TEXT,
ADD COLUMN "lastVerifiedDate" DATE,
ADD COLUMN "sourceProvider" TEXT;

CREATE INDEX "support_directory_entries_stateName_district_idx"
ON "support_directory_entries"("stateName", "district");

CREATE INDEX "support_directory_entries_verificationStatus_idx"
ON "support_directory_entries"("verificationStatus");

CREATE INDEX "support_directory_entries_sourceProvider_externalId_idx"
ON "support_directory_entries"("sourceProvider", "externalId");
