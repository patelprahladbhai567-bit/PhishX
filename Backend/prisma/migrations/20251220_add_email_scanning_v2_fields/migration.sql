-- AlterTable: Add V2 Email Scanning Pipeline fields to EmailScan

ALTER TABLE "EmailScan" ADD COLUMN "isInsider" BOOLEAN,
ADD COLUMN "vipSpoofRisk" TEXT,
ADD COLUMN "blocklistRisk" TEXT,
ADD COLUMN "domainAgeRisk" TEXT,
ADD COLUMN "domainAge" INTEGER,
ADD COLUMN "domainCreatedDate" TIMESTAMP(3),
ADD COLUMN "urlScanRisk" TEXT,
ADD COLUMN "shortUrlRisk" TEXT,
ADD COLUMN "fraudDomainRisk" TEXT,
ADD COLUMN "spfResult" TEXT,
ADD COLUMN "dkimResult" TEXT,
ADD COLUMN "dmarcResult" TEXT,
ADD COLUMN "authRisk" TEXT,
ADD COLUMN "keywordRisk" TEXT;

-- Remove old riskScore field if it exists
ALTER TABLE "EmailScan" DROP COLUMN IF EXISTS "riskScore";
