import { Router, Request, Response } from 'express';
import { professionalsController } from './modules/professionals/professionals.controller';
import { servicesController } from './modules/services/services.controller';
import { appointmentsController } from './modules/appointments/appointments.controller';
import { financeController } from './modules/finance/finance.controller';
import { salonsController } from './modules/salons/salons.controller';
import { authController } from './modules/auth/auth.controller';
import { platformController } from './modules/platform/platform.controller';
import { auditController } from './modules/audit/audit.controller';
import { notificationsController } from './modules/notifications/notifications.controller';
import { commissionsController } from './modules/commissions/commissions.controller';
import { authenticateToken, requireRole, verifyTenantOwnership } from './modules/auth/auth.middleware';
import { validate } from './common/validate.middleware';
import { anonymizeClientSchema } from './modules/appointments/appointments.dto';
import {
  createTransactionSchema,
  recordDailyClosingSchema,
  reverseTransactionSchema,
} from './modules/finance/finance.dto';
import {
  createScheduleBlockSchema,
  updateBusinessHoursSchema,
  updateSubscriptionSchema,
} from './modules/salons/salons.dto';
import { db } from './db';
import { prisma } from './lib/prisma';

export const appRouter = Router();

// Health check endpoint (testa conexão real com PostgreSQL via Prisma)
appRouter.get('/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      architecture: 'Layered Clean Architecture (Controller -> Service -> Repository)',
    });
  } catch (err: any) {
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      error: err?.message || 'Database connection check failed',
    });
  }
});

// Modular Domain Routes
appRouter.use('/auth', authController.router);
appRouter.use('/platform', platformController.router);
appRouter.use('/professionals', professionalsController.router);
appRouter.use('/services', servicesController.router);
appRouter.use('/appointments', appointmentsController.router);
appRouter.use('/finance', financeController.router);
appRouter.use('/financial', financeController.router);
appRouter.use('/salons', salonsController.router);
appRouter.use('/audit', auditController.router);
appRouter.use('/notifications', notificationsController.router);
appRouter.use('/commissions', commissionsController.router);

// Direct compatibility aliases (protected by authentication, RBAC & Anti-IDOR tenant ownership)
appRouter.get(
  '/transactions',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  (req, res) => financeController.getTransactions(req, res)
);
appRouter.post(
  '/transactions',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: createTransactionSchema }),
  (req, res) => financeController.createTransaction(req, res)
);
appRouter.post(
  '/transactions/:id/reverse',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: reverseTransactionSchema }),
  (req, res) => financeController.reverseTransaction(req, res)
);
appRouter.patch(
  '/transactions/:id/reverse',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: reverseTransactionSchema }),
  (req, res) => financeController.reverseTransaction(req, res)
);
appRouter.delete(
  '/transactions/:id',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  (req, res) => financeController.deleteTransaction(req, res)
);

appRouter.get(
  '/daily-closings',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  (req, res) => financeController.getDailyClosings(req, res)
);
appRouter.post(
  '/daily-closings',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: recordDailyClosingSchema }),
  (req, res) => financeController.saveDailyClosing(req, res)
);
appRouter.delete(
  '/daily-closings/:id',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  (req, res) => financeController.reopenDailyClosing(req, res)
);

appRouter.get('/business-hours', (req, res) => salonsController.getBusinessHours(req, res));
appRouter.put(
  '/business-hours',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: updateBusinessHoursSchema }),
  (req, res) => salonsController.updateBusinessHours(req, res)
);

appRouter.get('/schedule-blocks', (req, res) => salonsController.getScheduleBlocks(req, res));
appRouter.post(
  '/schedule-blocks',
  authenticateToken,
  verifyTenantOwnership,
  validate({ body: createScheduleBlockSchema }),
  (req, res) => salonsController.saveScheduleBlock(req, res)
);
appRouter.delete(
  '/schedule-blocks/:id',
  authenticateToken,
  verifyTenantOwnership,
  (req, res) => salonsController.deleteScheduleBlock(req, res)
);

appRouter.get('/subscription', (req, res) => salonsController.getSubscription(req, res));
appRouter.put(
  '/subscription',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: updateSubscriptionSchema }),
  (req, res) => salonsController.updateSubscription(req, res)
);

// Client phone lookup is strictly protected (Prevents public LGPD enumeration)
appRouter.get('/client-lookup/:phone', authenticateToken, verifyTenantOwnership, (req, res) => appointmentsController.lookupClient(req, res));

// LGPD Art. 18: Anonymization endpoint (Restricted to Salon Admin / Owner + Zod validation)
appRouter.post(
  '/anonymize-client',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
  verifyTenantOwnership,
  validate({ body: anonymizeClientSchema }),
  (req, res) => appointmentsController.anonymizeClient(req, res)
);

// Global database reset: Strictly protected for SUPER_ADMIN only
appRouter.post('/reset', authenticateToken, requireRole(['SUPER_ADMIN']), (_req: Request, res: Response) => {
  const defaults = db.reset();
  res.json({ success: true, message: 'Dados restaurados com sucesso pelo Administrador', data: defaults });
});
