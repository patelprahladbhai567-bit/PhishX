-- Remove old V1 detection fields from EmailScan table
-- These fields have been replaced by V2 detection fields

ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "detectionScore";
ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "keywords";
ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "urls";
ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "vipSpoof";
ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "vipSpoofDetails";
ALTER TABLE "public"."EmailScan" DROP COLUMN IF EXISTS "customRuleMatches";
