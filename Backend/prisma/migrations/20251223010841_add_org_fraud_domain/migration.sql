/*
  Warnings:

  - You are about to drop the column `detectionScore` on the `EmailScan` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."EmailScan" DROP COLUMN "detectionScore";

-- CreateTable
CREATE TABLE "public"."OrgFraudDomain" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'CUSTOM_RULE',
    "ruleId" TEXT,
    "severity" TEXT NOT NULL DEFAULT 'HIGH',
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrgFraudDomain_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrgFraudDomain_orgId_idx" ON "public"."OrgFraudDomain"("orgId");

-- CreateIndex
CREATE INDEX "OrgFraudDomain_domain_idx" ON "public"."OrgFraudDomain"("domain");

-- CreateIndex
CREATE UNIQUE INDEX "OrgFraudDomain_orgId_domain_key" ON "public"."OrgFraudDomain"("orgId", "domain");
