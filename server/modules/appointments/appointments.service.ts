import { Appointment, Transaction, PaymentMethod } from '../../../src/types';
import { AppointmentsRepository, appointmentsRepository, AppointmentFilters } from './appointments.repository';
import { notificationsService } from '../notifications/notifications.service';
import { commissionsService } from '../commissions/commissions.service';
import { db } from '../../db';

export class AppointmentsService {
  constructor(private repository: AppointmentsRepository = appointmentsRepository) {}

  public list(filters?: AppointmentFilters): Appointment[] {
    return this.repository.findAll(filters);
  }

  public getById(id: string): Appointment {
    const app = this.repository.findById(id);
    if (!app) {
      throw new Error(`Agendamento '${id}' não encontrado.`);
    }
    return app;
  }

  public create(data: Partial<Appointment>): Appointment {
    if (!data.clientName || !data.clientPhone) {
      throw new Error('Nome e telefone do cliente são obrigatórios.');
    }
    if (!data.serviceId || !data.serviceName) {
      throw new Error('Serviço é obrigatório.');
    }
    if (!data.date || !data.startTime) {
      throw new Error('Data e horário de início são obrigatórios.');
    }

    const appointment: Appointment = {
      id: data.id || `app_${Date.now()}`,
      salonId: data.salonId,
      clientName: data.clientName.trim(),
      clientPhone: data.clientPhone.trim(),
      clientEmail: data.clientEmail?.trim() || '',
      serviceId: data.serviceId,
      serviceName: data.serviceName,
      serviceDuration: Number(data.serviceDuration) || 45,
      servicePrice: Number(data.servicePrice) || 0,
      professionalId: data.professionalId,
      professionalName: data.professionalName,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime || data.startTime,
      status: data.status || 'PENDENTE',
      notes: data.notes || '',
      lgpdConsent: data.lgpdConsent ?? true,
      lgpdConsentAt: data.lgpdConsentAt || new Date().toISOString(),
      isAnonymized: false,
      createdAt: data.createdAt || new Date().toISOString(),
      completedAt: data.completedAt,
      paymentMethod: data.paymentMethod,
      finalAmount: data.finalAmount,
      transactionId: data.transactionId,
    };

    const created = this.repository.create(appointment);

    // Disparo automático via Evolution API v2 (sem bloquear) ao receber solicitação PENDENTE ou já CONFIRMADO
    if (created.status === 'PENDENTE') {
      notificationsService.notifyBookingReceived(created).catch(() => {});
    } else if (created.status === 'CONFIRMADO') {
      notificationsService.notifyAppointmentStatusChange(created).catch(() => {});
    }

    return created;
  }

  public update(id: string, updates: Partial<Appointment>): Appointment {
    const existing = this.getById(id);

    // Business Logic: If status is being updated to CONCLUIDO with a payment method,
    // automatically generate the financial transaction if not already created
    if (updates.status === 'CONCLUIDO' && (updates.paymentMethod || existing.paymentMethod)) {
      const pMethod = (updates.paymentMethod || existing.paymentMethod) as PaymentMethod;
      const amount = updates.finalAmount ?? existing.finalAmount ?? existing.servicePrice;

      if (!existing.transactionId && !updates.transactionId) {
        const txId = `trx_app_${existing.id}`;
        const tx: Transaction = {
          id: txId,
          salonId: existing.salonId,
          appointmentId: existing.id,
          professionalId: existing.professionalId,
          professionalName: existing.professionalName,
          type: 'ENTRADA',
          category: 'SERVICO',
          description: `Atendimento: ${existing.serviceName} - ${existing.clientName}`,
          amount,
          paymentMethod: pMethod,
          date: updates.date || existing.date,
          createdAt: new Date().toISOString(),
        };
        db.createTransaction(tx);
        updates.transactionId = txId;
      }

      if (!updates.completedAt) {
        updates.completedAt = new Date().toISOString();
      }
    }

    const updated = this.repository.update(id, updates);
    if (!updated) {
      throw new Error(`Falha ao atualizar agendamento '${id}'.`);
    }

    // Cálculo automático de comissão do profissional ao concluir atendimento (CONCLUIDO)
    if (updates.status === 'CONCLUIDO') {
      const totalAmount = updated.finalAmount ?? updated.servicePrice ?? 0;
      const productAmt = updates.productAmount ?? updated.productAmount ?? 0;
      const tipAmt = updates.tipAmount ?? updated.tipAmount ?? 0;
      const serviceAmt = Math.max(0, totalAmount - productAmt - tipAmt);

      commissionsService.recordCheckoutCommission({
        appointment: updated,
        serviceAmount: serviceAmt,
        productAmount: productAmt,
        tipAmount: tipAmt,
        transactionId: updated.transactionId,
      });
    }

    // Disparo automático via Evolution API v2 ao aprovar, cancelar ou concluir no checkout
    if (
      updates.status &&
      updates.status !== existing.status &&
      (updates.status === 'CONFIRMADO' ||
        updates.status === 'CANCELADO' ||
        updates.status === 'CONCLUIDO')
    ) {
      notificationsService.notifyAppointmentStatusChange(updated).catch(() => {});
    }

    return updated;
  }

  public delete(id: string, deletedByUserId?: string): Appointment {
    const existing = this.getById(id);
    this.repository.delete(id, deletedByUserId);
    return existing;
  }

  public lookupClient(phone: string): { found: boolean; client?: { name: string; phone: string; email?: string; notes?: string } } {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8) {
      return { found: false };
    }

    const matches = this.repository.findByPhone(digits);
    if (matches.length > 0) {
      const latest = matches[0];
      return {
        found: true,
        client: {
          name: latest.clientName,
          phone: latest.clientPhone,
          email: latest.clientEmail,
          notes: latest.notes,
        },
      };
    }

    return { found: false };
  }

  public anonymizeClient(phone: string): { success: boolean; modifiedCount: number; message: string } {
    const res = this.repository.anonymizeByPhone(phone);
    return {
      success: true,
      modifiedCount: res.modifiedCount,
      message: `${res.modifiedCount} registros de atendimentos foram anonimizados conforme LGPD Art. 18.`,
    };
  }
}

export const appointmentsService = new AppointmentsService();
