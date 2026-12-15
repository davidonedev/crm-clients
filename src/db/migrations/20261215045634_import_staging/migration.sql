-- AlterEnum
ALTER TYPE "BatchStatus" ADD VALUE 'MAPPING';

-- AlterTable
ALTER TABLE "import_batches" ADD COLUMN     "columnMap" JSONB,
ADD COLUMN     "headers" JSONB;

-- AlterTable
ALTER TABLE "import_rows" ADD COLUMN     "matchedRowNumber" INTEGER,
ALTER COLUMN "matchStatus" SET DEFAULT 'NEW';
