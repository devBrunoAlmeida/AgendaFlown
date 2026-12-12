import { Router, Request, Response } from 'express';
import { CommissionsService, commissionsService } from './commissions.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateToken,
  requireRole,
  verifyTenantOwnership,
} from '../auth/auth.middleware';
import {
  queryCommissionsSummarySchema,
  createCommissionPayoutSchema,
} from './commissions.dto';

export class CommissionsController {
  public router = Router();

  constructor(private service: CommissionsService = commissionsService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    this.router.get(
      '/summary',
      authenticateToken,
      verifyTenantOwnership,
      validate({ query: queryCommissionsSummarySchema }),
      this.getSummary.bind(this)
    );

    this.router.post(
      '/payouts',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ body: createCommissionPayoutSchema }),
      this.createPayout.bind(this)
    );
  }

  public getSummary(req: Request, res: Response): void {
    try {
      const { salonId, professionalId, startDate, endDate } = req.query as any;

      let effectiveSalonId = salonId;
      if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.salonId) {
        effectiveSalonId = req.user.salonId;
      }

      // RBAC: Profissional da equipe só pode consultar o próprio extrato de comissões
      let effectiveProfId = professionalId;
      if (req.user?.role === 'PROFISSIONAL' && req.user.professionalId) {
        effectiveProfId = req.user.professionalId;
      }

      const summary = this.service.getSummary({
        salonId: effectiveSalonId,
        professionalId: effectiveProfId,
        startDate,
        endDate,
      });

      res.json(summary);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Erro ao calcular resumo de comissões.' });
    }
  }

  public async createPayout(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body.salonId || req.user?.salonId;
      const result = await this.service.settlePayout(
        { ...req.body, salonId },
        req.user?.userId || 'admin',
        req.ip
      );
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Não foi possível liquidar o repasse de comissão.' });
    }
  }
}

export const commissionsController = new CommissionsController();
