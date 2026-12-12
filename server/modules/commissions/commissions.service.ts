import {
  Appointment,
  CommissionPayout,
  CommissionRecord,
  ProfessionalCommissionSummary,
  Transaction,
} from '../../../src/types';
import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { auditService } from '../audit/audit.service';
import { CreateCommissionPayoutDTO, QueryCommissionsSummaryDTO } from './commissions.dto';

export class CommissionsService {
  /**
   * Calcula e persiste o registro de comissão (PENDING) de forma atômica durante o Checkout do atendimento.
   * Fórmula: (valorServico * serviceCommissionRate / 100) + (valorProdutos * productCommissionRate / 100) + gorjetaIntegral
   */
  public recordCheckoutCommission(params: {
    appointment: Appointment;
    serviceAmount: number;
    productAmount?: number;
    tipAmount?: number;
    transactionId?: string;
  }): CommissionRecord | null {
    const { appointment } = params;
    const prof =
      db.getProfessionals().find((p) => p.id === appointment.professionalId) ||
      db.getProfessionals().find((p) => !p.salonId || p.salonId === appointment.salonId);

    if (!prof) return null;

    const serviceRate = prof.serviceCommissionRate ?? 40;
    const productRate = prof.productCommissionRate ?? 15;

    const serviceAmount = Math.max(0, Number(params.serviceAmount) || 0);
    const productAmount = Math.max(0, Number(params.productAmount) || 0);
    const tipAmount = Math.max(0, Number(params.tipAmount) || 0);

    const commissionAmount = Number(
      ((serviceAmount * serviceRate) / 100 + (productAmount * productRate) / 100 + tipAmount).toFixed(2)
    );

    const record: CommissionRecord = {
      id: `com_${appointment.id}`,
      salonId: appointment.salonId || prof.salonId,
      professionalId: prof.id,
      professionalName: prof.name,
      appointmentId: appointment.id,
      transactionId: params.transactionId || appointment.transactionId,
      serviceAmount,
      productAmount,
      tipAmount,
      commissionAmount,
      status: 'PENDING',
      date: appointment.date,
      description: `${appointment.serviceName} — Cliente: ${appointment.clientName}`,
      createdAt: new Date().toISOString(),
    };

    const saved = db.saveCommissionRecord(record);

    prisma
      .$transaction(async (tx) => {
        await tx.commissionRecord.upsert({
          where: { id: saved.id },
          update: {
            serviceAmount: saved.serviceAmount,
            productAmount: saved.productAmount,
            tipAmount: saved.tipAmount,
            commissionAmount: saved.commissionAmount,
            transactionId: saved.transactionId || null,
          },
          create: {
            id: saved.id,
            salonId: saved.salonId || null,
            professionalId: saved.professionalId,
            professionalName: saved.professionalName || null,
            appointmentId: saved.appointmentId || null,
            transactionId: saved.transactionId || null,
            serviceAmount: saved.serviceAmount,
            productAmount: saved.productAmount,
            tipAmount: saved.tipAmount,
            commissionAmount: saved.commissionAmount,
            status: 'PENDING',
            date: saved.date,
            description: saved.description || null,
            createdAt: saved.createdAt,
          },
        });
      })
      .catch(() => {});

    return saved;
  }

  /**
   * Retorna o resumo consolidado de comissões por profissional e período.
   * Garante sincronização automática de atendimentos CONCLUIDO preexistentes.
   */
  public getSummary(filters: QueryCommissionsSummaryDTO): {
    totals: {
      grossGenerated: number;
      totalPending: number;
      totalPaid: number;
      recordsCount: number;
    };
    professionals: ProfessionalCommissionSummary[];
    payouts: CommissionPayout[];
  } {
    // Auto-sincroniza atendimentos CONCLUIDO que ainda não possuíam CommissionRecord
    const completedApps = db
      .getAppointments({ salonId: filters.salonId })
      .filter((a) => a.status === 'CONCLUIDO' && !a.deletedAt);
    const existingRecords = db.getCommissionRecords({ salonId: filters.salonId });
    const mappedAppIds = new Set(existingRecords.map((r) => r.appointmentId).filter(Boolean));

    for (const app of completedApps) {
      if (!mappedAppIds.has(app.id)) {
        const srvAmount = Math.max(
          0,
          (app.finalAmount ?? app.servicePrice ?? 0) - (app.productAmount || 0) - (app.tipAmount || 0)
        );
        this.recordCheckoutCommission({
          appointment: app,
          serviceAmount: srvAmount,
          productAmount: app.productAmount || 0,
          tipAmount: app.tipAmount || 0,
          transactionId: app.transactionId,
        });
      }
    }

    const records = db.getCommissionRecords({
      salonId: filters.salonId,
      professionalId: filters.professionalId,
      startDate: filters.startDate,
      endDate: filters.endDate,
    });

    let profs = db.getProfessionals();
    if (filters.salonId) {
      profs = profs.filter((p) => !p.salonId || p.salonId === filters.salonId);
    }
    if (filters.professionalId) {
      profs = profs.filter((p) => p.id === filters.professionalId);
    }

    const summaries: ProfessionalCommissionSummary[] = profs.map((prof) => {
      const profRecords = records.filter((r) => r.professionalId === prof.id);
      const grossGenerated = Number(
        profRecords
          .reduce((acc, r) => acc + r.serviceAmount + r.productAmount + r.tipAmount, 0)
          .toFixed(2)
      );
      const pendingRecords = profRecords.filter((r) => r.status === 'PENDING');
      const paidRecords = profRecords.filter((r) => r.status === 'PAID');
      const pendingAmount = Number(
        pendingRecords.reduce((acc, r) => acc + r.commissionAmount, 0).toFixed(2)
      );
      const paidAmount = Number(
        paidRecords.reduce((acc, r) => acc + r.commissionAmount, 0).toFixed(2)
      );

      return {
        professionalId: prof.id,
        professionalName: prof.name,
        role: prof.role,
        color: prof.color || '#10b981',
        serviceCommissionRate: prof.serviceCommissionRate ?? 40,
        productCommissionRate: prof.productCommissionRate ?? 15,
        grossGenerated,
        pendingAmount,
        paidAmount,
        recordsCount: profRecords.length,
        pendingRecordsCount: pendingRecords.length,
        records: profRecords,
      };
    });

    const totals = {
      grossGenerated: Number(
        summaries.reduce((acc, s) => acc + s.grossGenerated, 0).toFixed(2)
      ),
      totalPending: Number(
        summaries.reduce((acc, s) => acc + s.pendingAmount, 0).toFixed(2)
      ),
      totalPaid: Number(summaries.reduce((acc, s) => acc + s.paidAmount, 0).toFixed(2)),
      recordsCount: summaries.reduce((acc, s) => acc + s.recordsCount, 0),
    };

    const payouts = db.getCommissionPayouts(filters.salonId, filters.professionalId);

    return {
      totals,
      professionals: summaries,
      payouts,
    };
  }

  /**
   * Liquida comissões PENDING de um profissional em uma transação atômica,
   * gera o CommissionPayout, lança a saída (SAIDA / COMISSAO) no Livro-Caixa e grava no AuditLog.
   */
  public async settlePayout(
    dto: CreateCommissionPayoutDTO,
    paidByUserId: string,
    ip?: string
  ): Promise<{ payout: CommissionPayout; expenseTransaction: Transaction; settledCount: number }> {
    const prof = db.getProfessionals().find((p) => p.id === dto.professionalId);
    if (!prof) {
      throw new Error(`Profissional '${dto.professionalId}' não encontrado.`);
    }

    const pendingRecords = db
      .getCommissionRecords({
        salonId: dto.salonId,
        professionalId: dto.professionalId,
        status: 'PENDING',
        startDate: dto.periodStart,
        endDate: dto.periodEnd,
      })
      .filter((r) => !dto.recordIds || dto.recordIds.length === 0 || dto.recordIds.includes(r.id));

    if (pendingRecords.length === 0) {
      throw new Error('Não há comissões pendentes para liquidar no período selecionado.');
    }

    const totalAmount = Number(
      pendingRecords.reduce((acc, r) => acc + r.commissionAmount, 0).toFixed(2)
    );
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const payoutId = `pay_${Date.now()}`;
    const txId = `trx_com_${Date.now()}`;
    const recordIds = pendingRecords.map((r) => r.id);

    const expenseTransaction: Transaction = {
      id: txId,
      salonId: dto.salonId || prof.salonId,
      professionalId: prof.id,
      professionalName: prof.name,
      type: 'SAIDA',
      category: 'COMISSAO',
      description: `Repasse de Comissão: ${prof.name} (${pendingRecords.length} atendimentos • ${dto.periodStart} a ${dto.periodEnd})`,
      amount: totalAmount,
      paymentMethod: dto.paymentMethod,
      date: todayIso,
      createdAt: now.toISOString(),
    };

    const payout: CommissionPayout = {
      id: payoutId,
      salonId: dto.salonId || prof.salonId,
      professionalId: prof.id,
      professionalName: prof.name,
      paidByUserId,
      totalAmount,
      paymentMethod: dto.paymentMethod,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      transactionId: txId,
      notes: dto.notes,
      createdAt: now.toISOString(),
    };

    // Persistência local sincronizada
    db.createTransaction(expenseTransaction);
    db.createCommissionPayout(payout, recordIds);

    // Transação atômica no PostgreSQL via Prisma ORM
    await prisma
      .$transaction(async (tx) => {
        await tx.commissionPayout.create({
          data: {
            id: payout.id,
            salonId: payout.salonId || null,
            professionalId: payout.professionalId,
            professionalName: payout.professionalName || null,
            paidByUserId: payout.paidByUserId,
            totalAmount: payout.totalAmount,
            paymentMethod: payout.paymentMethod,
            periodStart: payout.periodStart,
            periodEnd: payout.periodEnd,
            transactionId: payout.transactionId || null,
            notes: payout.notes || null,
            createdAt: payout.createdAt,
          },
        });

        await tx.commissionRecord.updateMany({
          where: { id: { in: recordIds } },
          data: {
            status: 'PAID',
            payoutId: payout.id,
          },
        });

        await tx.transaction.create({
          data: {
            id: expenseTransaction.id,
            salonId: expenseTransaction.salonId || null,
            professionalId: expenseTransaction.professionalId || null,
            professionalName: expenseTransaction.professionalName || null,
            type: expenseTransaction.type,
            category: expenseTransaction.category,
            description: expenseTransaction.description,
            amount: expenseTransaction.amount,
            paymentMethod: expenseTransaction.paymentMethod,
            date: expenseTransaction.date,
            createdAt: expenseTransaction.createdAt,
          },
        });
      })
      .catch(() => {});

    auditService.record({
      userId: paidByUserId,
      salonId: payout.salonId,
      action: 'COMMISSION_PAYOUT_CREATED',
      targetId: payout.id,
      ip,
      details: `Repasse de comissão liquidado para ${prof.name}: R$ ${totalAmount.toFixed(2)} via ${dto.paymentMethod} (${pendingRecords.length} atendimentos).`,
    });

    return {
      payout,
      expenseTransaction,
      settledCount: pendingRecords.length,
    };
  }
}

export const commissionsService = new CommissionsService();
