/*
  Warnings:

  - Added the optional column `orgId` to the `EmailScan` table.

*/
-- AlterTable
ALTER TABLE "public"."CustomRule" ALTER COLUMN "action" DROP NOT NULL,
ALTER COLUMN "action" SET DEFAULT 'FLAG',
ALTER COLUMN "createdBy" DROP NOT NULL;

-- AlterTable
ALTER TABLE "public"."EmailScan" ADD COLUMN "orgId" TEXT;

-- CreateIndex
CREATE INDEX "EmailScan_orgId_idx" ON "public"."EmailScan"("orgId");
