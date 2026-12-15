-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "comment" TEXT,
ADD COLUMN     "prospectStatus" TEXT;

-- CreateIndex
CREATE INDEX "leads_prospectStatus_idx" ON "leads"("prospectStatus");
