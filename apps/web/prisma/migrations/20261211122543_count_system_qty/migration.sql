-- AlterTable
ALTER TABLE "PhysicalCount" ADD COLUMN     "countType" TEXT NOT NULL DEFAULT 'BLIND_COUNT',
ADD COLUMN     "systemQtyAtCount" INTEGER;
