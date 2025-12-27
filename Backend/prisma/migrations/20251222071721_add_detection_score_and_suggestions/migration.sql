-- AlterTable
ALTER TABLE "public"."EmailScan" ADD COLUMN     "detectionScore" JSONB,
ADD COLUMN     "suggestions" JSONB;
