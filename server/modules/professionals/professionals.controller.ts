import { Router, Request, Response } from 'express';
import { ProfessionalsService, professionalsService } from './professionals.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateToken,
  requireRole,
  verifyTenantOwnership,
  userOwnsOrBelongsToSalon,
} from '../auth/auth.middleware';
import { auditService } from '../audit/audit.service';
import {
  createProfessionalSchema,
  professionalIdParamSchema,
  updateCommissionRulesSchema,
} from './professionals.dto';

export class ProfessionalsController {
  public router = Router();

  constructor(private service: ProfessionalsService = professionalsService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    this.router.get('/', this.getAll.bind(this));
    this.router.get('/:id', validate({ params: professionalIdParamSchema }), this.getById.bind(this));
    this.router.post(
      '/',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ body: createProfessionalSchema }),
      this.save.bind(this)
    );
    this.router.put(
      '/:id/commission-rules',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ params: professionalIdParamSchema, body: updateCommissionRulesSchema }),
      this.updateCommissionRules.bind(this)
    );
    this.router.delete(
      '/:id',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ params: professionalIdParamSchema }),
      this.delete.bind(this)
    );
  }

  public getAll(_req: Request, res: Response): void {
    try {
      const list = this.service.listAll();
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Erro ao buscar profissionais' });
    }
  }

  public getById(req: Request, res: Response): void {
    try {
      const prof = this.service.getById(req.params.id);
      res.json(prof);
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public save(req: Request, res: Response): void {
    try {
      const result = this.service.createOrUpdate(req.body);
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public updateCommissionRules(req: Request, res: Response): void {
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
          message: 'Você não pode alterar regras de comissão de profissionais de outro salão.',
        });
        return;
      }

      const updated = this.service.updateCommissionRules(req.params.id, req.body);
      auditService.record({
        userId: req.user?.userId || 'admin',
        salonId: updated.salonId || req.user?.salonId,
        action: 'COMMISSION_RULES_UPDATED',
        targetId: updated.id,
        ip: req.ip,
        details: `Regras de comissão de ${updated.name} atualizadas: Serviços ${updated.serviceCommissionRate}% | Produtos ${updated.productCommissionRate}%.`,
      });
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
          message: 'Você não pode excluir profissionais de outro estabelecimento.',
        });
        return;
      }
      this.service.delete(req.params.id);
      res.json({ success: true, message: 'Profissional excluído com sucesso' });
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }
}

export const professionalsController = new ProfessionalsController();
