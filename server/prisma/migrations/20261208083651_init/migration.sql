-- CreateEnum
CREATE TYPE "Role" AS ENUM ('FAMILY', 'FIELD_WORKER');

-- CreateEnum
CREATE TYPE "PreferredLanguage" AS ENUM ('EN', 'TE');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('FAMILY_LOGIN', 'FAMILY_REGISTER', 'WORKER_LOGIN');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "workerId" TEXT,
    "authorised" BOOLEAN NOT NULL DEFAULT true,
    "stateName" TEXT,
    "district" TEXT,
    "village" TEXT,
    "preferredLanguage" "PreferredLanguage" NOT NULL DEFAULT 'EN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "otpHash" TEXT NOT NULL,
    "workerId" TEXT,
    "registrationPayload" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revoked_tokens" (
    "jti" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "revoked_tokens_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "users_workerId_key" ON "users"("workerId");

-- CreateIndex
CREATE INDEX "otp_challenges_mobile_purpose_idx" ON "otp_challenges"("mobile", "purpose");
