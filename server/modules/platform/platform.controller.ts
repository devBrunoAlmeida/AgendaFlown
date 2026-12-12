import { Router, Request, Response } from 'express';
import { PlatformService, platformService } from './platform.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateToken,
  requireRole,
  optionalAuth,
  validateStepUpTokenIfPresent,
} from '../auth/auth.middleware';
import {
  updatePlatformSettingsSchema,
  createVoucherSchema,
  updateVoucherSchema,
  validateVoucherSchema,
  extendTrialSchema,
} from './platform.dto';

export class PlatformController {
  public router: Router;
  private service: PlatformService;

  constructor(service: PlatformService = platformService) {
    this.router = Router();
    this.service = service;
    this.initRoutes();
  }

  private initRoutes(): void {
    // Platform Settings
    this.router.get('/settings', optionalAuth, this.getSettings.bind(this));
    this.router.put(
      '/settings',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      validate({ body: updatePlatformSettingsSchema }),
      this.updateSettings.bind(this)
    );

    // Vouchers / Coupons
    this.router.get(
      '/vouchers',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      this.listVouchers.bind(this)
    );
    this.router.post(
      '/vouchers',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      validate({ body: createVoucherSchema }),
      this.createVoucher.bind(this)
    );
    this.router.patch(
      '/vouchers/:id',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      validate({ body: updateVoucherSchema }),
      this.updateVoucher.bind(this)
    );
    this.router.delete(
      '/vouchers/:id',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      this.deleteVoucher.bind(this)
    );
    this.router.post(
      '/vouchers/validate',
      validate({ body: validateVoucherSchema }),
      this.validateVoucher.bind(this)
    );

    // Subscribers & SaaS Management
    this.router.get(
      '/subscribers',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      this.listSubscribers.bind(this)
    );
    this.router.post(
      '/subscribers/:id/trial',
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validateStepUpTokenIfPresent,
      validate({ body: extendTrialSchema }),
      this.extendTrial.bind(this)
    );
  }

  public getSettings(_req: Request, res: Response): void {
    try {
      const settings = this.service.getSettings();
      res.json(settings);
    } catch (err: any) {
      res.status(500).json({ error: 'Erro ao consultar configurações da plataforma', details: err.message });
    }
  }

  public updateSettings(req: Request, res: Response): void {
    try {
      const updated = this.service.updateSettings(req.body);
      res.json({
        message: 'Configurações de planos e precificação atualizadas pelo Criador da plataforma!',
        settings: updated,
      });
    } catch (err: any) {
      res.status(400).json({ error: 'Erro ao salvar configurações da plataforma', details: err.message });
    }
  }

  public listVouchers(_req: Request, res: Response): void {
    try {
      const list = this.service.listVouchers();
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: 'Erro ao listar vouchers', details: err.message });
    }
  }

  public createVoucher(req: Request, res: Response): void {
    try {
      const voucher = this.service.createVoucher(req.body);
      res.status(201).json({
        message: `Cupom ${voucher.code} criado com sucesso!`,
        voucher,
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao criar cupom' });
    }
  }

  public updateVoucher(req: Request, res: Response): void {
    try {
      const updated = this.service.updateVoucher(req.params.id, req.body);
      res.json({
        message: 'Cupom atualizado com sucesso!',
        voucher: updated,
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao atualizar cupom' });
    }
  }

  public deleteVoucher(req: Request, res: Response): void {
    try {
      this.service.deleteVoucher(req.params.id);
      res.json({ message: 'Cupom excluído com sucesso!' });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao excluir cupom' });
    }
  }

  public validateVoucher(req: Request, res: Response): void {
    try {
      const { code, currentTotal } = req.body;
      const result = this.service.validateAndApplyVoucher(code, currentTotal);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao validar cupom' });
    }
  }

  public listSubscribers(_req: Request, res: Response): void {
    try {
      const subscribers = this.service.listSubscribers();
      res.json(subscribers);
    } catch (err: any) {
      res.status(500).json({ error: 'Erro ao listar assinantes', details: err.message });
    }
  }

  public extendTrial(req: Request, res: Response): void {
    try {
      const { id } = req.params;
      const { days } = req.body;
      const updatedSub = this.service.extendTrial(id, days);
      res.json({
        message: `Período de teste prorrogado em +${days} dias com sucesso!`,
        subscription: updatedSub,
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao prorrogar período de teste' });
    }
  }
}

export const platformController = new PlatformController();
