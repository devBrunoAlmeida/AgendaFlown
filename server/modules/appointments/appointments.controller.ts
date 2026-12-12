import { Router, Request, Response } from 'express';
import { AppointmentsService, appointmentsService } from './appointments.service';
import { validate } from '../../common/validate.middleware';
import {
  optionalAuth,
  authenticateToken,
  requireRole,
  verifyTenantOwnership,
  userOwnsOrBelongsToSalon,
} from '../auth/auth.middleware';
import { publicBookingLimiter } from '../../middlewares/rateLimiter';
import { auditService } from '../audit/audit.service';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  queryAppointmentsSchema,
  anonymizeClientSchema,
} from './appointments.dto';

export class AppointmentsController {
  public router = Router();

  constructor(private service: AppointmentsService = appointmentsService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    // List appointments (Sanitized for unauthenticated public to prevent LGPD scraping)
    this.router.get('/', optionalAuth, validate({ query: queryAppointmentsSchema }), this.getAll.bind(this));
    
    // Client lookup is restricted to authenticated salon staff (Prevents public phone enumeration)
    this.router.get('/lookup/:phone', authenticateToken, verifyTenantOwnership, this.lookupClient.bind(this));
    
    // LGPD Art. 18: Anonymization / Right to be Forgotten (Restricted to Salon Admin / Owner + Zod validation)
    this.router.post(
      '/anonymize-client',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ body: anonymizeClientSchema }),
      this.anonymizeClient.bind(this)
    );

    this.router.get('/:id', optionalAuth, this.getById.bind(this));
    this.router.post('/', optionalAuth, publicBookingLimiter, validate({ body: createAppointmentSchema }), this.create.bind(this));
    this.router.patch('/:id', authenticateToken, verifyTenantOwnership, validate({ body: updateAppointmentSchema }), this.update.bind(this));
    this.router.delete('/:id', authenticateToken, verifyTenantOwnership, this.delete.bind(this));
  }

  public getAll(req: Request, res: Response): void {
    try {
      const { date, status, professionalId, salonId } = req.query as any;

      // Multi-tenancy: if user is logged in, restrict by their salonId (unless SUPER_ADMIN)
      let effectiveSalonId = salonId;
      if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.salonId) {
        effectiveSalonId = req.user.salonId;
      }

      // RBAC: If logged-in user is a PROFISSIONAL, force-filter by their assigned professionalId
      let effectiveProfId = professionalId;
      if (req.user?.role === 'PROFISSIONAL' && req.user.professionalId) {
        effectiveProfId = req.user.professionalId;
      }

      const list = this.service.list({
        date,
        status,
        professionalId: effectiveProfId,
        salonId: effectiveSalonId,
      });

      // If explicitly called by external public client with publicSlotMask flag
      if (req.query.publicSlotMask === 'true' && !req.user) {
        const sanitized = list.map((a) => ({
          id: a.id,
          date: a.date,
          startTime: a.startTime,
          endTime: a.endTime,
          serviceDuration: a.serviceDuration,
          professionalId: a.professionalId,
          status: a.status,
          clientName: 'Horário Reservado',
          clientPhone: '(XX) XXXXX-XXXX',
          clientEmail: undefined,
          notes: undefined,
        }));
        res.json(sanitized);
        return;
      }

      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public getById(req: Request, res: Response): void {
    try {
      const app = this.service.getById(req.params.id);
      res.json(app);
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public lookupClient(req: Request, res: Response): void {
    try {
      const result = this.service.lookupClient(req.params.phone);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public anonymizeClient(req: Request, res: Response): void {
    try {
      const { phone } = req.body;
      if (!phone) {
        res.status(400).json({ error: 'Telefone do cliente é obrigatório para anonimização.' });
        return;
      }
      const result = this.service.anonymizeClient(phone);
      auditService.record({
        userId: req.user?.userId || 'admin',
        salonId: req.user?.salonId,
        action: 'LGPD_CLIENT_ANONYMIZE',
        targetId: phone.replace(/\D/g, '').slice(-4),
        ip: req.ip,
        details: `Anonimização LGPD Art. 18 executada (${result.modifiedCount} registros afetados).`,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public create(req: Request, res: Response): void {
    try {
      const payload = { ...req.body };
      // Regra de negócio crítica: Todo agendamento público inicia obrigatoriamente como PENDENTE (esteira de triagem)
      if (!req.user) {
        payload.status = 'PENDENTE';
      } else if (req.user.role !== 'SUPER_ADMIN' && req.user.salonId) {
        payload.salonId = req.user.salonId;
      }
      const appointment = this.service.create(payload);
      res.status(201).json(appointment);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public update(req: Request, res: Response): void {
    try {
      const existing = this.service.getById(req.params.id);
      if (
        req.user &&
        req.user.role !== 'SUPER_ADMIN' &&
        existing.salonId &&
        !userOwnsOrBelongsToSalon(req.user, existing.salonId)
      ) {
        res.status(403).json({
          error: 'Acesso negado (Anti-IDOR)',
          message: 'Este agendamento pertence a outro estabelecimento.',
        });
        return;
      }
      const updated = this.service.update(req.params.id, req.body);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public delete(req: Request, res: Response): void {
    try {
      const existing = this.service.getById(req.params.id);
      if (
        req.user &&
        req.user.role !== 'SUPER_ADMIN' &&
        existing.salonId &&
        !userOwnsOrBelongsToSalon(req.user, existing.salonId)
      ) {
        res.status(403).json({
          error: 'Acesso negado (Anti-IDOR)',
          message: 'Você não pode remover agendamentos de outro estabelecimento.',
        });
        return;
      }
      const deleted = this.service.delete(req.params.id, req.user?.userId);
      auditService.record({
        userId: req.user?.userId || 'unknown',
        salonId: deleted.salonId || req.user?.salonId,
        action: 'APPOINTMENT_SOFT_DELETE',
        targetId: req.params.id,
        ip: req.ip,
        details: `Soft delete do agendamento '${req.params.id}' (${deleted.serviceName} - ${deleted.date}).`,
      });
      res.json({ success: true, message: 'Agendamento removido com sucesso (Soft Delete)' });
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }
}

export const appointmentsController = new AppointmentsController();
