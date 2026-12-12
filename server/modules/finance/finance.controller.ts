import { Router, Request, Response } from 'express';
import {
  FinanceService,
  financeService,
  CashRegisterClosedError,
} from './finance.service';
import { validate } from '../../common/validate.middleware';
import {
  authenticateJWT,
  requireRole,
  verifyTenantOwnership,
  userOwnsOrBelongsToSalon,
} from '../auth/auth.middleware';
import { auditService } from '../audit/audit.service';
import {
  createTransactionSchema,
  recordDailyClosingSchema,
  reverseTransactionSchema,
} from './finance.dto';

const FINANCE_ADMIN_ROLES: Array<'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE'> = [
  'SUPER_ADMIN',
  'ADMIN',
  'ASSINANTE',
];

export class FinanceController {
  public router = Router();

  constructor(private service: FinanceService = financeService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    // Transactions - Strictly protected by authentication, RBAC & Anti-IDOR tenant verification
    this.router.get(
      '/transactions',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      this.getTransactions.bind(this)
    );

    this.router.post(
      '/transactions',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: createTransactionSchema }),
      this.createTransaction.bind(this)
    );

    // Estorno Contábil Imutável (POST /transactions/:id/reverse e PATCH /transactions/:id/reverse)
    this.router.post(
      '/transactions/:id/reverse',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: reverseTransactionSchema }),
      this.reverseTransaction.bind(this)
    );

    this.router.patch(
      '/transactions/:id/reverse',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: reverseTransactionSchema }),
      this.reverseTransaction.bind(this)
    );

    // Rota legada DELETE convertida para Estorno Contábil (nunca faz DELETE físico)
    this.router.delete(
      '/transactions/:id',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      this.deleteTransaction.bind(this)
    );

    // Daily Closings - Strictly protected by authentication, RBAC & Anti-IDOR
    this.router.get(
      '/daily-closings',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      this.getDailyClosings.bind(this)
    );

    this.router.get(
      '/daily-summary/:date',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      this.getDailySummary.bind(this)
    );

    this.router.post(
      '/daily-closings',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      validate({ body: recordDailyClosingSchema }),
      this.saveDailyClosing.bind(this)
    );

    this.router.delete(
      '/daily-closings/:id',
      authenticateJWT,
      requireRole(FINANCE_ADMIN_ROLES),
      verifyTenantOwnership,
      this.reopenDailyClosing.bind(this)
    );
  }

  public getTransactions(req: Request, res: Response): void {
    try {
      if (req.user && req.user.role === 'PROFISSIONAL') {
        res.status(403).json({
          error: 'Acesso negado',
          message:
            'Profissionais da equipe não têm permissão para acessar o fluxo de caixa global da empresa.',
        });
        return;
      }

      const { month, type, category, status, salonId } = req.query as any;

      let effectiveSalonId = salonId;
      if (req.user && req.user.role !== 'SUPER_ADMIN' && req.user.salonId) {
        effectiveSalonId = req.user.salonId;
      }

      const list = this.service.listTransactions({
        month: typeof month === 'string' ? month : undefined,
        type: typeof type === 'string' ? type : undefined,
        category: typeof category === 'string' ? category : undefined,
        status:
          status === 'ATIVO' || status === 'ESTORNADO' || status === 'ALL'
            ? status
            : undefined,
        salonId: effectiveSalonId,
      });
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public createTransaction(req: Request, res: Response): void {
    try {
      const data = { ...req.body };
      if (req.user && req.user.salonId && !data.salonId) {
        data.salonId = req.user.salonId;
      }
      const tx = this.service.createTransaction(data);
      auditService.record({
        userId: req.user?.userId || 'unknown',
        salonId: tx.salonId || req.user?.salonId,
        action: 'TRANSACTION_CREATE',
        targetId: tx.id,
        ip: req.ip,
        details: `Lançamento financeiro criado: ${tx.type} (${tx.category}) R$ ${tx.amount.toFixed(2)} [${tx.paymentMethod || 'N/A'}] - ${tx.description}`,
      });
      res.status(201).json(tx);
    } catch (err: any) {
      if (err instanceof CashRegisterClosedError) {
        res.status(409).json({ error: 'Caixa Fechado', message: err.message });
        return;
      }
      res.status(400).json({ error: err.message });
    }
  }

  public reverseTransaction(req: Request, res: Response): void {
    try {
      const existing = this.service
        .listTransactions()
        .find((t) => t.id === req.params.id);

      if (!existing) {
        res.status(404).json({ error: `Lançamento '${req.params.id}' não encontrado.` });
        return;
      }

      if (
        req.user &&
        req.user.role !== 'SUPER_ADMIN' &&
        existing.salonId &&
        !userOwnsOrBelongsToSalon(req.user, existing.salonId)
      ) {
        res.status(403).json({
          error: 'Acesso negado (Anti-IDOR)',
          message: 'Você não pode estornar lançamentos financeiros de outro estabelecimento.',
        });
        return;
      }

      const reason = (req.body?.reason || '').trim();
      const reversedBy = req.user?.email || req.user?.userId || 'Gestor';

      const { transaction, revertedAppointment } = this.service.reverseTransaction(
        req.params.id,
        {
          reversedBy,
          reason,
        }
      );

      auditService.record({
        userId: req.user?.userId || reversedBy,
        salonId: transaction.salonId || req.user?.salonId,
        action: 'TRANSACTION_REVERSE',
        targetId: transaction.id,
        ip: req.ip,
        details: `Estorno contábil do lançamento '${transaction.id}' (${transaction.description}) | Valor: R$ ${transaction.amount.toFixed(2)} | Meio: ${transaction.paymentMethod || 'N/A'} | Motivo: "${reason}" | Responsável: ${reversedBy}${revertedAppointment ? ` | Agendamento '${revertedAppointment.id}' revertido de CONCLUIDO para CONFIRMADO.` : ''}`,
      });

      res.json({
        success: true,
        transaction,
        revertedAppointment,
        message: revertedAppointment
          ? 'Lançamento estornado com sucesso. O agendamento vinculado retornou para Confirmado.'
          : 'Lançamento estornado com sucesso e registrado na trilha de auditoria.',
      });
    } catch (err: any) {
      if (err instanceof CashRegisterClosedError) {
        res.status(409).json({ error: 'Caixa Fechado', message: err.message });
        return;
      }
      res.status(400).json({ error: err.message });
    }
  }

  public deleteTransaction(req: Request, res: Response): void {
    // Redireciona qualquer chamada DELETE para o motor de Estorno Imutável
    req.body = {
      reason: req.body?.reason || 'Estorno solicitado pelo gestor no Livro-Caixa',
    };
    this.reverseTransaction(req, res);
  }

  public getDailyClosings(req: Request, res: Response): void {
    try {
      const salonId =
        req.user && req.user.role !== 'SUPER_ADMIN' && req.user.salonId
          ? req.user.salonId
          : (req.query.salonId as string | undefined);
      const closings = this.service.listDailyClosings(salonId);
      res.json(closings);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public getDailySummary(req: Request, res: Response): void {
    try {
      const salonId =
        req.user && req.user.role !== 'SUPER_ADMIN' && req.user.salonId
          ? req.user.salonId
          : (req.query.salonId as string | undefined);
      const summary = this.service.getDailyReckoning(req.params.date, salonId);
      res.json(summary);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  public saveDailyClosing(req: Request, res: Response): void {
    try {
      const data = { ...req.body };
      if (req.user && req.user.salonId && !data.salonId) {
        data.salonId = req.user.salonId;
      }
      const closing = this.service.recordDailyClosing(data);
      auditService.record({
        userId: req.user?.userId || 'unknown',
        salonId: closing.salonId || req.user?.salonId,
        action: 'DAILY_CLOSING_SAVE',
        targetId: closing.id,
        ip: req.ip,
        details: `Fechamento diário de caixa registrado para ${closing.date} por ${closing.closedBy} (Saldo líquido: R$ ${closing.netBalance.toFixed(2)}).`,
      });
      res.status(201).json(closing);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public reopenDailyClosing(req: Request, res: Response): void {
    try {
      this.service.reopenDailyClosing(req.params.id);
      auditService.record({
        userId: req.user?.userId || 'unknown',
        salonId: req.user?.salonId,
        action: 'DAILY_CLOSING_REOPEN',
        targetId: req.params.id,
        ip: req.ip,
        details: `Reabertura de fechamento diário de caixa '${req.params.id}'.`,
      });
      res.json({ success: true, message: 'Caixa reaberto com sucesso' });
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }
}

export const financeController = new FinanceController();
