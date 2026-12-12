import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Graceful shutdown handlers
const shutdownPrisma = async () => {
  try {
    await prisma.$disconnect();
  } catch {
    // ignore disconnect errors during exit
  }
};

process.on('beforeExit', shutdownPrisma);
process.on('SIGINT', async () => {
  await shutdownPrisma();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await shutdownPrisma();
  process.exit(0);
});
