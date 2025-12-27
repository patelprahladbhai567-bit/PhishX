-- CreateTable
CREATE TABLE "public"."EmailScan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "messageHash" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "html" TEXT,
    "headers" JSONB,
    "status" TEXT NOT NULL,
    "riskScore" DOUBLE PRECISION,
    "riskLevel" TEXT,
    "keywords" JSONB,
    "urls" JSONB,
    "vipSpoof" BOOLEAN,
    "vipSpoofDetails" JSONB,
    "customRuleMatches" JSONB,
    "attachmentAnalysis" JSONB,
    "emailDate" TIMESTAMP(3) NOT NULL,
    "scannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CustomRule" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailScan_messageHash_key" ON "public"."EmailScan"("messageHash");

-- CreateIndex
CREATE INDEX "EmailScan_userId_idx" ON "public"."EmailScan"("userId");

-- CreateIndex
CREATE INDEX "EmailScan_integrationId_idx" ON "public"."EmailScan"("integrationId");

-- CreateIndex
CREATE INDEX "EmailScan_riskLevel_idx" ON "public"."EmailScan"("riskLevel");

-- CreateIndex
CREATE INDEX "EmailScan_status_idx" ON "public"."EmailScan"("status");

-- CreateIndex
CREATE INDEX "CustomRule_orgId_idx" ON "public"."CustomRule"("orgId");
