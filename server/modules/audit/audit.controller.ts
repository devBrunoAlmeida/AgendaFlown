import { Router, Request, Response } from 'express';
import { AuditService, auditService } from './audit.service';
import { authenticateToken, requireRole } from '../auth/auth.middleware';

export class AuditController {
  public router = Router();

  constructor(private service: AuditService = auditService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    this.router.get(
      '/',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      this.getLogs.bind(this)
    );
  }

  public getLogs(req: Request, res: Response): void {
    try {
      const effectiveSalonId =
        req.user?.role === 'SUPER_ADMIN'
          ? (req.query.salonId as string | undefined)
          : req.user?.salonId;
      const logs = this.service.list(effectiveSalonId);
      res.json(logs);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Erro ao consultar trilha de auditoria.' });
    }
  }
}

export const auditController = new AuditController();
