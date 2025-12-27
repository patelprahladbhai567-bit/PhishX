-- CreateTable
CREATE TABLE "public"."URLVTScan" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "analysisId" TEXT,
    "maliciousCount" INTEGER NOT NULL DEFAULT 0,
    "suspiciousCount" INTEGER NOT NULL DEFAULT 0,
    "harmlessCount" INTEGER NOT NULL DEFAULT 0,
    "undetectedCount" INTEGER NOT NULL DEFAULT 0,
    "lastAnalysisDate" TIMESTAMP(3),
    "isMalicious" BOOLEAN NOT NULL DEFAULT false,
    "isSuspicious" BOOLEAN NOT NULL DEFAULT false,
    "vtResultCached" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "URLVTScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "URLVTScan_url_key" ON "public"."URLVTScan"("url");

-- CreateIndex
CREATE INDEX "URLVTScan_url_idx" ON "public"."URLVTScan"("url");

-- CreateIndex
CREATE INDEX "URLVTScan_isMalicious_idx" ON "public"."URLVTScan"("isMalicious");
