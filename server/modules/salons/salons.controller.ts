import { Router, Request, Response } from 'express';
import { SalonsService, salonsService } from './salons.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateJWT,
  requireRole,
  verifyTenantOwnership,
  userOwnsOrBelongsToSalon,
} from '../auth/auth.middleware';
import {
  updateSalonSchema,
  updateBusinessHoursSchema,
  createScheduleBlockSchema,
  updateSubscriptionSchema,
} from './salons.dto';

const SALON_MANAGER_ROLES: Array<'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE'> = [
  'SUPER_ADMIN',
  'ADMIN',
  'ASSINANTE',
];

export class SalonsController {
  public router = Router();

  constructor(private service: SalonsService = salonsService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    // Salons (Configurações do Salão restritas a gestores/proprietários)
    this.router.get('/', this.getSalons.bind(this));
    this.router.get('/:id', this.getSalonById.bind(this));
    this.router.post(
      '/',
      authenticateJWT,
      requireRole(SALON_MANAGER_ROLES),
      verifyTenantOwnership,
      validate({ body: updateSalonSchema }),
      this.saveSalon.bind(this)
    );

    // Business Hours (Edição de expediente semanal restrita a gestores/proprietários)
    this.router.get('/settings/business-hours', this.getBusinessHours.bind(this));
    this.router.put(
      '/settings/business-hours',
      authenticateJWT,
      requireRole(SALON_MANAGER_ROLES),
      verifyTenantOwnership,
      validate({ body: updateBusinessHoursSchema }),
      this.updateBusinessHours.bind(this)
    );

    // Schedule Blocks (Permitido também para PROFISSIONAL registrar bloqueios pessoais)
    this.router.get('/settings/schedule-blocks', this.getScheduleBlocks.bind(this));
    this.router.post(
      '/settings/schedule-blocks',
      authenticateJWT,
      verifyTenantOwnership,
      validate({ body: createScheduleBlockSchema }),
      this.saveScheduleBlock.bind(this)
    );
    this.router.delete(
      '/settings/schedule-blocks/:id',
      authenticateJWT,
      verifyTenantOwnership,
      this.deleteScheduleBlock.bind(this)
    );

    // Subscription (Assinatura do estabelecimento restrita a gestores/proprietários)
    this.router.get('/settings/subscription', this.getSubscription.bind(this));
    this.router.put(
      '/settings/subscription',
      authenticateJWT,
      requireRole(SALON_MANAGER_ROLES),
      verifyTenantOwnership,
      validate({ body: updateSubscriptionSchema }),
      this.updateSubscription.bind(this)
    );
  }

  public getSalons(_req: Request, res: Response): void {
    try {
      res.json(this.service.listSalons());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public getSalonById(req: Request, res: Response): void {
    try {
      res.json(this.service.getSalonById(req.params.id));
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public saveSalon(req: Request, res: Response): void {
    try {
      if (req.body.id && req.user && req.user.role !== 'SUPER_ADMIN') {
        const existing = this.service.listSalons().find((s) => s.id === req.body.id);
        if (existing && !userOwnsOrBelongsToSalon(req.user, existing.id)) {
          res.status(403).json({
            error: 'Acesso negado (Anti-IDOR)',
            message: 'Você não possui permissão para alterar os dados de outro estabelecimento.',
          });
          return;
        }
      }
      const saved = this.service.updateSalon(req.body);
      res.json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public getBusinessHours(_req: Request, res: Response): void {
    try {
      res.json(this.service.getBusinessHours());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public updateBusinessHours(req: Request, res: Response): void {
    try {
      const updated = this.service.updateBusinessHours(req.body);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public getScheduleBlocks(_req: Request, res: Response): void {
    try {
      res.json(this.service.listScheduleBlocks());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public saveScheduleBlock(req: Request, res: Response): void {
    try {
      const saved = this.service.saveScheduleBlock(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public deleteScheduleBlock(req: Request, res: Response): void {
    try {
      this.service.deleteScheduleBlock(req.params.id);
      res.json({ success: true, message: 'Bloqueio de agenda excluído com sucesso' });
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public getSubscription(_req: Request, res: Response): void {
    try {
      res.json(this.service.getSubscription());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public updateSubscription(req: Request, res: Response): void {
    try {
      const saved = this.service.updateSubscription(req.body);
      res.json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }
}

export const salonsController = new SalonsController();
