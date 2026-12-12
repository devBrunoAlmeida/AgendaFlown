-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'PAID');

-- AlterTable
ALTER TABLE "Professional" ADD COLUMN     "productCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "serviceCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "CommissionRecord" (
    "id" TEXT NOT NULL,
    "salonId" TEXT,
    "professionalId" TEXT NOT NULL,
    "professionalName" TEXT,
    "appointmentId" TEXT,
    "transactionId" TEXT,
    "serviceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "productAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tipAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commissionAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
    "payoutId" TEXT,
    "date" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TEXT NOT NULL,

    CONSTRAINT "CommissionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionPayout" (
    "id" TEXT NOT NULL,
    "salonId" TEXT,
    "professionalId" TEXT NOT NULL,
    "professionalName" TEXT,
    "paidByUserId" TEXT NOT NULL,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "periodStart" TEXT NOT NULL,
    "periodEnd" TEXT NOT NULL,
    "transactionId" TEXT,
    "notes" TEXT,
    "createdAt" TEXT NOT NULL,

    CONSTRAINT "CommissionPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CommissionRecord_appointmentId_key" ON "CommissionRecord"("appointmentId");

-- CreateIndex
CREATE INDEX "CommissionRecord_salonId_professionalId_status_idx" ON "CommissionRecord"("salonId", "professionalId", "status");

-- CreateIndex
CREATE INDEX "CommissionRecord_salonId_date_idx" ON "CommissionRecord"("salonId", "date");

-- CreateIndex
CREATE INDEX "CommissionRecord_payoutId_idx" ON "CommissionRecord"("payoutId");

-- CreateIndex
CREATE INDEX "CommissionPayout_salonId_professionalId_idx" ON "CommissionPayout"("salonId", "professionalId");

-- CreateIndex
CREATE INDEX "CommissionPayout_salonId_createdAt_idx" ON "CommissionPayout"("salonId", "createdAt");

-- AddForeignKey
ALTER TABLE "CommissionRecord" ADD CONSTRAINT "CommissionRecord_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionRecord" ADD CONSTRAINT "CommissionRecord_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionRecord" ADD CONSTRAINT "CommissionRecord_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "CommissionPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionPayout" ADD CONSTRAINT "CommissionPayout_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionPayout" ADD CONSTRAINT "CommissionPayout_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
