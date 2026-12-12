/*
  Warnings:

  - A unique constraint covering the columns `[whatsappInstanceName]` on the table `Salon` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Salon" ADD COLUMN     "whatsappAutoConfirm" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whatsappInstanceName" TEXT,
ADD COLUMN     "whatsappLastConnectedAt" TIMESTAMP(3),
ADD COLUMN     "whatsappPhone" TEXT,
ADD COLUMN     "whatsappReminderEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whatsappReminderHours" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "whatsappStatus" TEXT NOT NULL DEFAULT 'DISCONNECTED';

-- CreateIndex
CREATE UNIQUE INDEX "Salon_whatsappInstanceName_key" ON "Salon"("whatsappInstanceName");
