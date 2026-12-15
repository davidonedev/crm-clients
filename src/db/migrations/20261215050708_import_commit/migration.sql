-- AlterTable
ALTER TABLE "import_batches" ADD COLUMN     "committedAt" TIMESTAMP(3),
ADD COLUMN     "createdCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mergedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reactivatedCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "importBatchId" TEXT;

-- CreateIndex
CREATE INDEX "leads_importBatchId_idx" ON "leads"("importBatchId");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
