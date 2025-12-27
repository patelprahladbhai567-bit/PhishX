/*
  Warnings:

  - You are about to drop the `URLVTScan` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "public"."URLVTScan";

-- CreateTable
CREATE TABLE "public"."UrlVtScan" (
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

    CONSTRAINT "UrlVtScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UrlVtScan_url_key" ON "public"."UrlVtScan"("url");

-- CreateIndex
CREATE INDEX "UrlVtScan_url_idx" ON "public"."UrlVtScan"("url");

-- CreateIndex
CREATE INDEX "UrlVtScan_isMalicious_idx" ON "public"."UrlVtScan"("isMalicious");
