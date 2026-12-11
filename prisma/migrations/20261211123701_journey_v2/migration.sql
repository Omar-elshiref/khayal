-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('CURTAINS', 'MAINTENANCE', 'ACCESSORY');

-- CreateEnum
CREATE TYPE "TechSource" AS ENUM ('KHAYAL', 'SUPPLIER');

-- CreateEnum
CREATE TYPE "LineMode" AS ENUM ('AREA', 'PIECE');

-- DropForeignKey
ALTER TABLE "PurchaseOrder" DROP CONSTRAINT "PurchaseOrder_supplierId_fkey";

-- AlterTable
ALTER TABLE "Inspection" ADD COLUMN     "externalTechName" TEXT,
ADD COLUMN     "externalTechPhone" TEXT,
ADD COLUMN     "supplierId" TEXT,
ADD COLUMN     "techSource" "TechSource";

-- AlterTable
ALTER TABLE "Installation" ADD COLUMN     "externalTechName" TEXT,
ADD COLUMN     "externalTechPhone" TEXT,
ADD COLUMN     "supplierId" TEXT,
ADD COLUMN     "techSource" "TechSource";

-- AlterTable
ALTER TABLE "Measurement" ADD COLUMN     "color" TEXT,
ADD COLUMN     "curtainType" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "kind" "JobKind" NOT NULL DEFAULT 'CURTAINS',
ALTER COLUMN "number" DROP DEFAULT;
DROP SEQUENCE "Order_number_seq";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "confirmedById" TEXT;

-- AlterTable
ALTER TABLE "PurchaseOrder" ADD COLUMN     "supplierOrderNo" TEXT,
ALTER COLUMN "supplierId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "kind" "JobKind" NOT NULL DEFAULT 'CURTAINS';

-- AlterTable
ALTER TABLE "QuotationLine" ADD COLUMN     "mode" "LineMode" NOT NULL DEFAULT 'AREA';

-- AddForeignKey
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Installation" ADD CONSTRAINT "Installation_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
