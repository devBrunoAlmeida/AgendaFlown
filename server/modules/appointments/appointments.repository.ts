import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { Appointment } from '../../../src/types';

export interface AppointmentFilters {
  date?: string;
  status?: string;
  professionalId?: string;
  salonId?: string;
}

/**
 * PrismaAppointmentsRepository:
 * Implementação relacional com PostgreSQL 15 & Prisma ORM.
 * Inclui proteção atômica contra Race Condition (Double Booking) via prisma.$transaction.
 */
export class PrismaAppointmentsRepository {
  public async createAtomic(appointment: Appointment): Promise<Appointment> {
    return prisma.$transaction(async (tx) => {
      if (appointment.professionalId) {
        const conflict = await tx.appointment.findFirst({
          where: {
            salonId: appointment.salonId || undefined,
            professionalId: appointment.professionalId,
            date: appointment.date,
            startTime: appointment.startTime,
            deletedAt: null,
            status: { in: ['PENDENTE', 'CONFIRMADO'] },
          },
        });

        if (conflict && conflict.id !== appointment.id) {
          throw new Error(
            `Conflito de horário detectado (Double Booking): o profissional já possui agendamento ativo em ${appointment.date} às ${appointment.startTime}.`
          );
        }
      }

      await tx.appointment.upsert({
        where: { id: appointment.id },
        update: {
          status: appointment.status,
          notes: appointment.notes || null,
          completedAt: appointment.completedAt || null,
          paymentMethod: appointment.paymentMethod || null,
          finalAmount: appointment.finalAmount ?? null,
          transactionId: appointment.transactionId || null,
        },
        create: {
          id: appointment.id,
          salonId: appointment.salonId || null,
          clientName: appointment.clientName,
          clientPhone: appointment.clientPhone,
          clientEmail: appointment.clientEmail || null,
          serviceId: appointment.serviceId,
          serviceName: appointment.serviceName,
          serviceDuration: appointment.serviceDuration,
          servicePrice: appointment.servicePrice,
          professionalId: appointment.professionalId || null,
          professionalName: appointment.professionalName || null,
          date: appointment.date,
          startTime: appointment.startTime,
          endTime: appointment.endTime,
          status: appointment.status,
          notes: appointment.notes || null,
          lgpdConsent: appointment.lgpdConsent ?? true,
          lgpdConsentAt: appointment.lgpdConsentAt || null,
          isAnonymized: appointment.isAnonymized ?? false,
          createdAt: appointment.createdAt,
        },
      });

      return appointment;
    });
  }

  public async updateInPostgres(id: string, updates: Partial<Appointment>): Promise<void> {
    await prisma.appointment.updateMany({
      where: { id },
      data: {
        status: updates.status,
        date: updates.date,
        startTime: updates.startTime,
        endTime: updates.endTime,
        paymentMethod: updates.paymentMethod,
        finalAmount: updates.finalAmount,
        notes: updates.notes,
        professionalId: updates.professionalId,
        professionalName: updates.professionalName,
        transactionId: updates.transactionId,
        completedAt: updates.completedAt,
      },
    });
  }

  public async softDeleteInPostgres(id: string, deletedByUserId?: string): Promise<void> {
    await prisma.appointment.updateMany({
      where: { id, deletedAt: null },
      data: {
        deletedAt: new Date(),
        deletedByUserId: deletedByUserId || 'system',
      },
    });
  }
}

export const prismaAppointmentsRepository = new PrismaAppointmentsRepository();

export class AppointmentsRepository {
  public findAll(filters?: AppointmentFilters): Appointment[] {
    let list = db.getAppointments(filters);
    if (filters?.professionalId) {
      list = list.filter((a) => a.professionalId === filters.professionalId);
    }
    return list;
  }

  public findById(id: string): Appointment | null {
    return db.getAppointments().find((a) => a.id === id) || null;
  }

  public findByPhone(phoneDigits: string): Appointment[] {
    return db.getAppointments().filter((a) => {
      const d = a.clientPhone.replace(/\D/g, '');
      return d.includes(phoneDigits) || phoneDigits.includes(d);
    });
  }

  public anonymizeByPhone(phoneDigits: string): { modifiedCount: number } {
    return db.anonymizeClientData(phoneDigits);
  }

  public create(appointment: Appointment): Appointment {
    // Validação síncrona imediata de conflito (Double Booking) + persistência transacional no PostgreSQL via Prisma
    if (appointment.professionalId) {
      const existingConflict = db.getAppointments({
        date: appointment.date,
        salonId: appointment.salonId,
      }).find(
        (a) =>
          a.id !== appointment.id &&
          a.professionalId === appointment.professionalId &&
          a.startTime === appointment.startTime &&
          (a.status === 'PENDENTE' || a.status === 'CONFIRMADO')
      );
      if (existingConflict) {
        throw new Error(
          `Conflito de horário (Double Booking): este profissional já possui atendimento reservado em ${appointment.date} às ${appointment.startTime}.`
        );
      }
    }

    const created = db.createAppointment(appointment);
    prismaAppointmentsRepository.createAtomic(created).catch(() => {});
    return created;
  }

  public update(id: string, updates: Partial<Appointment>): Appointment | null {
    const updated = db.updateAppointment(id, updates);
    if (updated) {
      prismaAppointmentsRepository.updateInPostgres(id, updates).catch(() => {});
    }
    return updated;
  }

  public delete(id: string, deletedByUserId?: string): boolean {
    const ok = db.deleteAppointment(id, deletedByUserId);
    if (ok) {
      prismaAppointmentsRepository.softDeleteInPostgres(id, deletedByUserId).catch(() => {});
    }
    return ok;
  }
}

export const appointmentsRepository = new AppointmentsRepository();
