-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "confirmationSentAt" TIMESTAMP(3),
ADD COLUMN     "reminderSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Salon" ADD COLUMN     "evolutionInstanceName" TEXT,
ADD COLUMN     "whatsappConnected" BOOLEAN NOT NULL DEFAULT false;
