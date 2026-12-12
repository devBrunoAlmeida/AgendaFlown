import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { Transaction, DailyCashClosing, Appointment } from '../../../src/types';

export interface TransactionFilters {
  month?: string;
  type?: string;
  category?: string;
  status?: 'ATIVO' | 'ESTORNADO' | 'ALL';
  salonId?: string;
}

export class PrismaFinanceRepository {
  public async createTransaction(tx: Transaction): Promise<void> {
    await prisma.transaction.upsert({
      where: { id: tx.id },
      update: {
        amount: tx.amount,
        description: tx.description,
        paymentMethod: tx.paymentMethod || null,
        status: tx.status || 'ATIVO',
        reversedAt: tx.reversedAt ? new Date(tx.reversedAt) : null,
        reversedBy: tx.reversedBy || null,
        reversalReason: tx.reversalReason || null,
      },
      create: {
        id: tx.id,
        salonId: tx.salonId || null,
        appointmentId: tx.appointmentId || null,
        professionalId: tx.professionalId || null,
        professionalName: tx.professionalName || null,
        type: tx.type,
        category: tx.category,
        description: tx.description,
        amount: tx.amount,
        paymentMethod: tx.paymentMethod || null,
        date: tx.date,
        createdAt: tx.createdAt,
        status: tx.status || 'ATIVO',
        reversedAt: tx.reversedAt ? new Date(tx.reversedAt) : null,
        reversedBy: tx.reversedBy || null,
        reversalReason: tx.reversalReason || null,
      },
    });
  }

  public async reverseTransaction(
    id: string,
    params: { reversedBy: string; reversalReason: string; reversedAt: string },
    appointmentIdToRevert?: string
  ): Promise<void> {
    await prisma.transaction.updateMany({
      where: { id },
      data: {
        status: 'ESTORNADO',
        reversedAt: new Date(params.reversedAt),
        reversedBy: params.reversedBy,
        reversalReason: params.reversalReason,
      },
    });

    if (appointmentIdToRevert) {
      await prisma.appointment
        .updateMany({
          where: { id: appointmentIdToRevert, status: 'CONCLUIDO' },
          data: {
            status: 'CONFIRMADO',
            completedAt: null,
            transactionId: null,
          },
        })
        .catch(() => {});

      await prisma.commissionRecord
        .deleteMany({
          where: { appointmentId: appointmentIdToRevert, status: 'PENDING' },
        })
        .catch(() => {});
    }
  }

  public async saveDailyClosing(closing: DailyCashClosing): Promise<void> {
    await prisma.dailyCashClosing.upsert({
      where: { id: closing.id },
      update: {
        closedAt: closing.closedAt,
        closedBy: closing.closedBy,
        openingBalance: closing.openingBalance || 0,
        totalInflow: closing.totalInflow,
        totalOutflow: closing.totalOutflow,
        netBalance: closing.netBalance,
        appointmentsCount: closing.appointmentsCount,
        paymentBreakdown: closing.paymentBreakdown as any,
        cashExpected: closing.cashExpected,
        cashCounted: closing.cashCounted,
        cashDifference: closing.cashDifference,
        notes: closing.notes || null,
      },
      create: {
        id: closing.id,
        salonId: closing.salonId || null,
        date: closing.date,
        closedAt: closing.closedAt,
        closedBy: closing.closedBy,
        openingBalance: closing.openingBalance || 0,
        totalInflow: closing.totalInflow,
        totalOutflow: closing.totalOutflow,
        netBalance: closing.netBalance,
        appointmentsCount: closing.appointmentsCount,
        paymentBreakdown: closing.paymentBreakdown as any,
        cashExpected: closing.cashExpected,
        cashCounted: closing.cashCounted,
        cashDifference: closing.cashDifference,
        notes: closing.notes || null,
        status: closing.status || 'FECHADO',
      },
    });
  }

  public async deleteDailyClosing(id: string): Promise<void> {
    await prisma.dailyCashClosing.deleteMany({ where: { id } });
  }
}

export const prismaFinanceRepository = new PrismaFinanceRepository();

export class FinanceRepository {
  public findTransactions(filters?: TransactionFilters): Transaction[] {
    let list = db.getTransactions(filters);
    if (filters?.category) {
      list = list.filter((t) => t.category === filters.category);
    }
    return list;
  }

  public findTransactionById(id: string): Transaction | null {
    return db.getTransactions({ includeDeleted: true }).find((t) => t.id === id) || null;
  }

  public createTransaction(tx: Transaction): Transaction {
    const created = db.createTransaction(tx);
    prismaFinanceRepository.createTransaction(created).catch(() => {});
    return created;
  }

  public reverseTransaction(
    id: string,
    params: { reversedBy: string; reversalReason: string; reversedAt: string }
  ): { transaction: Transaction | null; revertedAppointment: Appointment | null } {
    const tx = db.reverseTransaction(id, params);
    let revertedAppointment: Appointment | null = null;

    if (tx && tx.appointmentId) {
      const linkedApp = db
        .getAppointments({ includeDeleted: true })
        .find((a) => a.id === tx.appointmentId);

      if (linkedApp && linkedApp.status === 'CONCLUIDO') {
        revertedAppointment = db.updateAppointment(linkedApp.id, {
          status: 'CONFIRMADO',
          completedAt: undefined,
          transactionId: undefined,
        });
      }
    }

    if (tx) {
      prismaFinanceRepository
        .reverseTransaction(id, params, revertedAppointment?.id)
        .catch(() => {});
    }

    return { transaction: tx, revertedAppointment };
  }

  public findDailyClosings(salonId?: string): DailyCashClosing[] {
    return db.getDailyClosings(salonId);
  }

  public findDailyClosingByDate(date: string, salonId?: string): DailyCashClosing | null {
    return db.findDailyClosingByDate(date, salonId);
  }

  public saveDailyClosing(closing: DailyCashClosing): DailyCashClosing {
    const saved = db.saveDailyClosing(closing);
    prismaFinanceRepository.saveDailyClosing(saved).catch(() => {});
    return saved;
  }

  public deleteDailyClosing(id: string): boolean {
    const ok = db.deleteDailyClosing(id);
    if (ok) {
      prismaFinanceRepository.deleteDailyClosing(id).catch(() => {});
    }
    return ok;
  }
}

export const financeRepository = new FinanceRepository();
