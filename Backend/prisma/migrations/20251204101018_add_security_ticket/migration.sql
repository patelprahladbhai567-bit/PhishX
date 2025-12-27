-- CreateTable
CREATE TABLE "public"."SecurityTicket" (
    "id" TEXT NOT NULL,
    "scanId" TEXT NOT NULL,
    "ticketSystem" TEXT NOT NULL,
    "externalId" TEXT,
    "externalUrl" TEXT,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "priority" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecurityTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecurityTicket_scanId_idx" ON "public"."SecurityTicket"("scanId");
