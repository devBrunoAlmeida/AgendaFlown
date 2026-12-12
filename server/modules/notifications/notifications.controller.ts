import { Router, Request, Response } from 'express';
import { NotificationsService, notificationsService } from './notifications.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateJWT,
  requireRole,
  verifyTenantOwnership,
} from '../auth/auth.middleware';
import {
  connectWhatsAppSchema,
  disconnectWhatsAppSchema,
  resetWhatsAppSchema,
  sendWhatsAppMessageSchema,
  testWhatsAppSchema,
  updateWhatsAppPreferencesSchema,
  whatsappWebhookSchema,
} from './notifications.dto';

const WHATSAPP_ADMIN_ROLES: Array<'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE'> = [
  'SUPER_ADMIN',
  'ADMIN',
  'ASSINANTE',
];

export class NotificationsController {
  public router = Router();

  constructor(private service: NotificationsService = notificationsService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    // Provisionamento e conexão de instância Multi-Tenant (QR Code)
    this.router.post(
      '/whatsapp/connect',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: connectWhatsAppSchema }),
      this.connectWhatsApp.bind(this)
    );

    // Status da instância do salão + sincronização com banco + automations
    this.router.get(
      '/whatsapp/status',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      this.getWhatsAppStatus.bind(this)
    );

    // Consulta dedicada dos 5 gatilhos e templates padrão/customizados do salão
    this.router.get(
      '/whatsapp/automations',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      this.getWhatsAppAutomations.bind(this)
    );

    // Atualização de preferências e/ou templates dos 5 momentos de envio
    this.router.patch(
      '/whatsapp/preferences',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: updateWhatsAppPreferencesSchema }),
      this.updateWhatsAppPreferences.bind(this)
    );

    this.router.patch(
      '/whatsapp/automations',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: updateWhatsAppPreferencesSchema }),
      this.updateWhatsAppPreferences.bind(this)
    );

    // Envio de mensagem real de teste pela instância do salão
    this.router.post(
      '/whatsapp/test',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: testWhatsAppSchema }),
      this.testWhatsApp.bind(this)
    );

    // Desconexão limpa (logout) da instância do salão
    this.router.post(
      '/whatsapp/disconnect',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: disconnectWhatsAppSchema }),
      this.disconnectWhatsApp.bind(this)
    );

    // Reset completo (logout + delete) para destravar sessões presas em CONNECTING/ERROR
    this.router.post(
      '/whatsapp/reset',
      authenticateJWT,
      requireRole(WHATSAPP_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: resetWhatsAppSchema }),
      this.resetWhatsApp.bind(this)
    );

    // Disparo ativo de mensagem WhatsApp (protegido por JWT + Anti-IDOR)
    this.router.post(
      '/whatsapp/send',
      authenticateJWT,
      verifyTenantOwnership,
      validate({ body: sendWhatsAppMessageSchema }),
      this.sendWhatsApp.bind(this)
    );

    // Webhook de retorno da Evolution API v2 (validado por header secreto apikey / X-Webhook-Secret)
    this.router.post(
      '/whatsapp/webhook',
      validate({ body: whatsappWebhookSchema }),
      this.handleWebhook.bind(this)
    );
  }

  public async connectWhatsApp(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body?.salonId || (req.query?.salonId as string) || req.user?.salonId;
      const result = await this.service.connectInstance(
        salonId,
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao iniciar conexão do WhatsApp.' });
    }
  }

  public async getWhatsAppStatus(req: Request, res: Response): Promise<void> {
    try {
      const salonId = (req.query.salonId as string) || req.user?.salonId;
      const connect = req.query.connect === 'true';
      const status = await this.service.getInstanceStatus(salonId, connect);
      res.json(status);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Erro ao verificar status da Evolution API.' });
    }
  }

  public getWhatsAppAutomations(req: Request, res: Response): void {
    try {
      const salonId = (req.query.salonId as string) || req.user?.salonId;
      const config = this.service.getAutomationsConfig(salonId);
      res.json(config);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Erro ao carregar automações do WhatsApp.' });
    }
  }

  public async testWhatsApp(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body.salonId || req.user?.salonId;
      const result = await this.service.sendTestMessage(
        { ...req.body, salonId },
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao enviar mensagem de teste.' });
    }
  }

  public async updateWhatsAppPreferences(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body.salonId || req.user?.salonId;
      const result = await this.service.updatePreferences(
        { ...req.body, salonId },
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao atualizar preferências do WhatsApp.' });
    }
  }

  public async disconnectWhatsApp(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body?.salonId || req.user?.salonId;
      const result = await this.service.disconnectInstance(
        salonId,
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao desconectar WhatsApp.' });
    }
  }

  public async resetWhatsApp(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body?.salonId || req.user?.salonId;
      const result = await this.service.resetInstance(
        salonId,
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao reiniciar instância do WhatsApp.' });
    }
  }

  public async sendWhatsApp(req: Request, res: Response): Promise<void> {
    try {
      const salonId = req.body.salonId || req.user?.salonId;
      const result = await this.service.sendMessage(
        { ...req.body, salonId },
        req.user?.userId || 'authenticated_user',
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha ao processar envio de WhatsApp.' });
    }
  }

  public async handleWebhook(req: Request, res: Response): Promise<void> {
    try {
      const expectedKey = process.env.EVOLUTION_API_KEY || '';
      const providedKey =
        (req.headers['apikey'] as string) ||
        (req.headers['x-webhook-secret'] as string) ||
        (req.query.apikey as string);

      if (!expectedKey || !providedKey || providedKey !== expectedKey) {
        res.status(401).json({
          error: 'Webhook não autorizado',
          message: 'Header apikey ou X-Webhook-Secret ausente ou inválido.',
        });
        return;
      }

      const result = await this.service.handleIncomingWebhook(req.body, req.ip);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao processar webhook do WhatsApp.' });
    }
  }
}

export const notificationsController = new NotificationsController();
