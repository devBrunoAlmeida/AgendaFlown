import { Transaction, DailyCashClosing, Appointment } from '../../../src/types';
import { FinanceRepository, financeRepository, TransactionFilters } from './finance.repository';
import { db } from '../../db';

export class CashRegisterClosedError extends Error {
  public readonly statusCode = 409;
  constructor(date: string) {
    super(
      `Operação bloqueada: o caixa do dia ${date} já está FECHADO. Reabra o caixa caso precise lançar ou estornar movimentações desta data.`
    );
    this.name = 'CashRegisterClosedError';
  }
}

export class FinanceService {
  constructor(private repository: FinanceRepository = financeRepository) {}

  public isDateClosed(date: string, salonId?: string): boolean {
    const closing = this.repository.findDailyClosingByDate(date, salonId);
    return Boolean(closing && closing.status === 'FECHADO');
  }

  // Transactions
  public listTransactions(filters?: TransactionFilters): Transaction[] {
    return this.repository.findTransactions(filters);
  }

  public createTransaction(data: Partial<Transaction>): Transaction {
    if (!data.description || data.description.trim().length === 0) {
      throw new Error('A descrição do lançamento financeiro é obrigatória.');
    }
    if (typeof data.amount !== 'number' || data.amount <= 0) {
      throw new Error('O valor do lançamento deve ser maior que zero.');
    }
    if (!data.date) {
      throw new Error('A data do lançamento é obrigatória.');
    }

    if (this.isDateClosed(data.date, data.salonId)) {
      throw new CashRegisterClosedError(data.date);
    }

    const tx: Transaction = {
      id: data.id || `trx_${Date.now()}`,
      salonId: data.salonId,
      appointmentId: data.appointmentId,
      professionalId: data.professionalId,
      professionalName: data.professionalName,
      type: data.type || 'SAIDA',
      category: data.category || 'OUTROS',
      description: data.description.trim(),
      amount: Number(data.amount),
      paymentMethod: data.paymentMethod,
      date: data.date,
      createdAt: data.createdAt || new Date().toISOString(),
      status: 'ATIVO',
    };

    return this.repository.createTransaction(tx);
  }

  public reverseTransaction(
    id: string,
    params: { reversedBy: string; reason: string }
  ): { transaction: Transaction; revertedAppointment: Appointment | null } {
    const existing = this.repository.findTransactionById(id);
    if (!existing) {
      throw new Error(`Transação '${id}' não encontrada.`);
    }

    if (existing.status === 'ESTORNADO') {
      throw new Error('Este lançamento financeiro já foi estornado anteriormente.');
    }

    const cleanReason = (params.reason || '').trim();
    if (cleanReason.length < 3) {
      throw new Error('O motivo do estorno é obrigatório e deve ter pelo menos 3 caracteres.');
    }

    if (this.isDateClosed(existing.date, existing.salonId)) {
      throw new CashRegisterClosedError(existing.date);
    }

    const reversedAt = new Date().toISOString();
    const result = this.repository.reverseTransaction(id, {
      reversedBy: params.reversedBy,
      reversalReason: cleanReason,
      reversedAt,
    });

    if (!result.transaction) {
      throw new Error(`Não foi possível estornar a transação '${id}'.`);
    }

    // Se houver outras transações ativas vinculadas ao mesmo agendamento (ex: produto extra no mesmo checkout), estorna-as também de forma atômica
    if (existing.appointmentId) {
      const siblingTxs = this.repository
        .findTransactions({ salonId: existing.salonId })
        .filter(
          (t) =>
            t.id !== existing.id &&
            t.appointmentId === existing.appointmentId &&
            (t.status || 'ATIVO') === 'ATIVO'
        );

      for (const sibling of siblingTxs) {
        this.repository.reverseTransaction(sibling.id, {
          reversedBy: params.reversedBy,
          reversalReason: `${cleanReason} (Estorno vinculado ao atendimento)`,
          reversedAt,
        });
      }
    }

    return {
      transaction: result.transaction,
      revertedAppointment: result.revertedAppointment,
    };
  }

  // Daily Cash Closings
  public listDailyClosings(salonId?: string): DailyCashClosing[] {
    return this.repository.findDailyClosings(salonId);
  }

  public getDailyClosingByDate(date: string, salonId?: string): DailyCashClosing | null {
    return this.repository.findDailyClosingByDate(date, salonId);
  }

  public getDailyReckoning(date: string, salonId?: string) {
    // Contabiliza exclusivamente transações com status ATIVO
    const dayTxs = db
      .getTransactions({ salonId })
      .filter((t) => t.date === date && (t.status || 'ATIVO') === 'ATIVO');

    const activeAppointmentIds = new Set(
      dayTxs.filter((t) => t.type === 'ENTRADA' && t.appointmentId).map((t) => t.appointmentId!)
    );

    const dayApps = db
      .getAppointments({ salonId })
      .filter(
        (a) =>
          a.date === date &&
          a.status === 'CONCLUIDO' &&
          (activeAppointmentIds.size === 0 ||
            !a.transactionId ||
            activeAppointmentIds.has(a.id))
      );

    const totalInflow = dayTxs
      .filter((t) => t.type === 'ENTRADA')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalOutflow = dayTxs
      .filter((t) => t.type === 'SAIDA')
      .reduce((sum, t) => sum + t.amount, 0);
    const netBalance = totalInflow - totalOutflow;

    return {
      date,
      totalInflow,
      totalOutflow,
      netBalance,
      appointmentsCount: dayApps.length,
      transactionsCount: dayTxs.length,
    };
  }

  public recordDailyClosing(data: Partial<DailyCashClosing>): DailyCashClosing {
    if (!data.date) {
      throw new Error('A data do fechamento diário é obrigatória.');
    }
    if (!data.closedBy || data.closedBy.trim().length === 0) {
      throw new Error('O nome do responsável pelo fechamento é obrigatório.');
    }

    const cashExpected = Number(data.cashExpected) || 0;
    const cashCounted = Number(data.cashCounted) || 0;
    const cashDifference = cashCounted - cashExpected;

    const closing: DailyCashClosing = {
      id: data.id || `close_${data.date}_${Date.now()}`,
      salonId: data.salonId,
      date: data.date,
      closedAt: data.closedAt || new Date().toISOString(),
      closedBy: data.closedBy.trim(),
      totalInflow: Number(data.totalInflow) || 0,
      totalOutflow: Number(data.totalOutflow) || 0,
      netBalance: Number(data.netBalance) || 0,
      appointmentsCount: Number(data.appointmentsCount) || 0,
      paymentBreakdown: data.paymentBreakdown || [
        { method: 'PIX', label: 'PIX', amount: 0, count: 0 },
        { method: 'CREDITO', label: 'Cartão de Crédito', amount: 0, count: 0 },
        { method: 'DEBITO', label: 'Cartão de Débito', amount: 0, count: 0 },
        { method: 'DINHEIRO', label: 'Dinheiro', amount: 0, count: 0 },
      ],
      openingBalance: Number(data.openingBalance) || 0,
      cashCounted,
      cashExpected,
      cashDifference,
      notes: data.notes?.trim() || '',
      status: 'FECHADO',
    };

    return this.repository.saveDailyClosing(closing);
  }

  public reopenDailyClosing(id: string): void {
    this.repository.deleteDailyClosing(id);
  }
}

export const financeService = new FinanceService();
