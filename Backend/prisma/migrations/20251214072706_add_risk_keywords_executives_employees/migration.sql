-- CreateTable
CREATE TABLE "public"."RiskKeyword" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'medium',
    "wordCount" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RiskKeyword_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."HighProfileExecutive" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "title" TEXT NOT NULL,
    "matchThreshold" INTEGER NOT NULL DEFAULT 80,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HighProfileExecutive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Employee" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RiskKeyword_orgId_idx" ON "public"."RiskKeyword"("orgId");

-- CreateIndex
CREATE INDEX "RiskKeyword_level_idx" ON "public"."RiskKeyword"("level");

-- CreateIndex
CREATE UNIQUE INDEX "RiskKeyword_orgId_keyword_key" ON "public"."RiskKeyword"("orgId", "keyword");

-- CreateIndex
CREATE INDEX "HighProfileExecutive_orgId_idx" ON "public"."HighProfileExecutive"("orgId");

-- CreateIndex
CREATE INDEX "HighProfileExecutive_name_idx" ON "public"."HighProfileExecutive"("name");

-- CreateIndex
CREATE UNIQUE INDEX "HighProfileExecutive_orgId_email_key" ON "public"."HighProfileExecutive"("orgId", "email");

-- CreateIndex
CREATE INDEX "Employee_orgId_idx" ON "public"."Employee"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_orgId_email_key" ON "public"."Employee"("orgId", "email");
