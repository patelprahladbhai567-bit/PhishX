-- Add regexRisk field to EmailScan table for REGEX pattern detection
ALTER TABLE "EmailScan" ADD COLUMN "regexRisk" TEXT;
