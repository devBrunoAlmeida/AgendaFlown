import { Router, Request, Response } from 'express';
import { ServicesService, servicesService } from './services.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateToken,
  requireRole,
  verifyTenantOwnership,
  userOwnsOrBelongsToSalon,
} from '../auth/auth.middleware';
import { createServiceSchema, serviceIdParamSchema } from './services.dto';

export class ServicesController {
  public router = Router();

  constructor(private service: ServicesService = servicesService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    this.router.get('/', this.getAll.bind(this));
    this.router.get('/:id', validate({ params: serviceIdParamSchema }), this.getById.bind(this));
    this.router.post(
      '/',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ body: createServiceSchema }),
      this.save.bind(this)
    );
    this.router.delete(
      '/:id',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN', 'ASSINANTE']),
      verifyTenantOwnership,
      validate({ params: serviceIdParamSchema }),
      this.delete.bind(this)
    );
  }

  public getAll(_req: Request, res: Response): void {
    try {
      res.json(this.service.listAll());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public getById(req: Request, res: Response): void {
    try {
      res.json(this.service.getById(req.params.id));
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public save(req: Request, res: Response): void {
    try {
      const created = this.service.createOrUpdate(req.body);
      res.status(201).json(created);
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
          message: 'Você não pode excluir serviços de outro estabelecimento.',
        });
        return;
      }
      this.service.delete(req.params.id);
      res.json({ success: true, message: 'Serviço excluído com sucesso' });
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }
}

export const servicesController = new ServicesController();
