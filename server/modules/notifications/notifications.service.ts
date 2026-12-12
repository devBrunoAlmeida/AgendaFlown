import {
  Appointment,
  UserProfile,
  WhatsAppAutomations,
  WhatsAppConnectResponse,
  WhatsAppInstanceStatus,
  WhatsAppPreferences,
  WhatsAppReminderHours,
  WhatsAppStatusResponse,
} from '../../../src/types';
import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { auditService } from '../audit/audit.service';
import {
  evolutionClient,
  extractPhoneFromJid,
  formatBrazilianWhatsAppNumber,
} from './evolution.client';
import {
  SendWhatsAppMessageDTO,
  TestWhatsAppDTO,
  UpdateWhatsAppPreferencesDTO,
  WhatsAppWebhookDTO,
} from './notifications.dto';
import {
  getDefaultWhatsAppAutomations,
  mergeWhatsAppAutomations,
  renderWhatsAppTemplate,
} from './whatsapp-templates';

export class NotificationsService {
  private reminderTimer: NodeJS.Timeout | null = null;

  private resolveSalon(salonId?: string): UserProfile {
    const salons = db.getSalons();
    if (salonId) {
      const found = salons.find((s) => s.id === salonId);
      if (found) return found;
    }
    return (
      salons[0] || {
        id: salonId || 'salon_principal',
        name: 'Administrador Demo',
        businessName: 'Estúdio Exemplo',
        slug: 'estudio-exemplo',
        profession: 'Gestão & Atendimento',
        phone: '11999990000',
        email: 'contato@exemplo.com',
        address: '',
        city: '',
        bio: '',
      }
    );
  }

  public getSalonInstanceName(salonId?: string): string {
    const salon = this.resolveSalon(salonId);
    const expectedName = `agendaflow-${salon.id}`;
    return salon.whatsappInstanceName || expectedName;
  }

  private normalizeReminderHours(hours?: number | null): WhatsAppReminderHours {
    if (hours === 1 || hours === 2 || hours === 4 || hours === 24) {
      return hours;
    }
    return 2;
  }

  public getSalonAutomations(salon: UserProfile): WhatsAppAutomations {
    return mergeWhatsAppAutomations(salon.whatsappAutomations, {
      whatsappAutoConfirm: salon.whatsappAutoConfirm,
      whatsappReminderEnabled: salon.whatsappReminderEnabled,
    });
  }

  private getSalonPreferences(salon: UserProfile): WhatsAppPreferences {
    const automations = this.getSalonAutomations(salon);
    return {
      whatsappAutoConfirm:
        salon.whatsappAutoConfirm ?? automations.bookingConfirmed.enabled ?? true,
      whatsappReminderEnabled:
        salon.whatsappReminderEnabled ?? automations.appointmentReminder.enabled ?? true,
      whatsappReminderHours: this.normalizeReminderHours(salon.whatsappReminderHours),
    };
  }

  private persistSalonWhatsAppFields(
    salon: UserProfile,
    updates: Partial<
      Pick<
        UserProfile,
        | 'whatsappInstanceName'
        | 'whatsappStatus'
        | 'whatsappPhone'
        | 'whatsappAutoConfirm'
        | 'whatsappReminderEnabled'
        | 'whatsappReminderHours'
        | 'whatsappLastConnectedAt'
        | 'whatsappConnected'
        | 'evolutionInstanceName'
        | 'whatsappAutomations'
      >
    >
  ): UserProfile {
    const merged: UserProfile = {
      ...salon,
      ...updates,
      whatsappConnected:
        updates.whatsappStatus !== undefined
          ? updates.whatsappStatus === 'OPEN'
          : salon.whatsappConnected,
      evolutionInstanceName:
        updates.whatsappInstanceName !== undefined
          ? updates.whatsappInstanceName
          : salon.evolutionInstanceName,
    };

    db.saveSalon(merged);

    prisma.salon
      .updateMany({
        where: { id: salon.id },
        data: {
          whatsappInstanceName: merged.whatsappInstanceName || null,
          whatsappStatus: merged.whatsappStatus || 'DISCONNECTED',
          whatsappPhone: merged.whatsappPhone || null,
          whatsappAutoConfirm: merged.whatsappAutoConfirm ?? true,
          whatsappReminderEnabled: merged.whatsappReminderEnabled ?? true,
          whatsappReminderHours: merged.whatsappReminderHours ?? 2,
          whatsappLastConnectedAt: merged.whatsappLastConnectedAt
            ? new Date(merged.whatsappLastConnectedAt)
            : null,
          whatsappConnected: merged.whatsappStatus === 'OPEN',
          evolutionInstanceName: merged.whatsappInstanceName || null,
          whatsappAutomations: (merged.whatsappAutomations as any) || undefined,
        },
      })
      .catch(() => {});

    return merged;
  }

  public buildFallbackWaMeUrl(phone: string, text: string): string {
    const cleanPhone = formatBrazilianWhatsAppNumber(phone);
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  }

  /**
   * POST /api/notifications/whatsapp/connect
   */
  public async connectInstance(
    salonId?: string,
    userId = 'system',
    ip?: string
  ): Promise<WhatsAppConnectResponse> {
    const salon = this.resolveSalon(salonId);
    const instanceName = `agendaflow-${salon.id}`;

    const currentState = await evolutionClient.getConnectionState(instanceName);

    if (currentState.connected) {
      const details = await evolutionClient.getInstanceDetails(instanceName);
      const realPhone = details.phone || currentState.phone || salon.whatsappPhone || undefined;
      const nowIso = new Date().toISOString();
      this.persistSalonWhatsAppFields(salon, {
        whatsappInstanceName: instanceName,
        whatsappStatus: 'OPEN',
        whatsappPhone: realPhone,
        whatsappLastConnectedAt: salon.whatsappLastConnectedAt || nowIso,
      });

      return {
        status: 'OPEN',
        qrCodeBase64: null,
        pairingCode: null,
        instanceName,
        message: 'WhatsApp já está conectado e ativo para este salão.',
      };
    }

    const createRes = await evolutionClient.createInstance(instanceName);

    let qrCodeBase64 = createRes.qrCodeBase64 || null;
    let pairingCode = createRes.pairingCode || null;
    let finalStatus: WhatsAppInstanceStatus = createRes.created ? createRes.status : 'ERROR';

    if (createRes.created && !qrCodeBase64 && finalStatus !== 'OPEN') {
      const qrRes = await evolutionClient.connectAndGetQrCode(instanceName);
      qrCodeBase64 = qrRes.qrcodeBase64 || null;
      pairingCode = qrRes.pairingCode || null;
      if (qrRes.connected) {
        finalStatus = 'OPEN';
      } else if (qrCodeBase64) {
        finalStatus = 'CONNECTING';
      }
    }

    const updatedStatus: WhatsAppInstanceStatus =
      finalStatus === 'OPEN' ? 'OPEN' : createRes.created ? 'CONNECTING' : 'ERROR';

    let connectedPhone = salon.whatsappPhone;
    if (updatedStatus === 'OPEN') {
      const details = await evolutionClient.getInstanceDetails(instanceName);
      if (details.phone) {
        connectedPhone = details.phone;
      }
    }

    this.persistSalonWhatsAppFields(salon, {
      whatsappInstanceName: instanceName,
      whatsappStatus: updatedStatus,
      ...(connectedPhone ? { whatsappPhone: connectedPhone } : {}),
      ...(updatedStatus === 'OPEN' ? { whatsappLastConnectedAt: new Date().toISOString() } : {}),
    });

    auditService.record({
      userId,
      salonId: salon.id,
      action: 'WHATSAPP_INSTANCE_CONNECTED',
      targetId: instanceName,
      ip,
      details: `Solicitação de conexão/provisionamento WhatsApp para instância ${instanceName} (status: ${updatedStatus}).`,
    });

    return {
      status: updatedStatus,
      qrCodeBase64,
      pairingCode,
      instanceName,
      message:
        updatedStatus === 'CONNECTING'
          ? 'Escaneie o QR Code com o WhatsApp do salão para concluir a conexão.'
          : updatedStatus === 'OPEN'
          ? 'WhatsApp conectado com sucesso!'
          : createRes.error || 'Não foi possível conectar ao servidor de WhatsApp no momento.',
    };
  }

  /**
   * GET /api/notifications/whatsapp/status
   */
  public async getInstanceStatus(
    salonId?: string,
    requestQrCode = false
  ): Promise<WhatsAppStatusResponse> {
    const salon = this.resolveSalon(salonId);
    const instanceName = salon.whatsappInstanceName || `agendaflow-${salon.id}`;
    const preferences = this.getSalonPreferences(salon);
    const automations = this.getSalonAutomations(salon);

    if (requestQrCode) {
      const connectRes = await this.connectInstance(salon.id);
      return {
        status: connectRes.status,
        phone: salon.whatsappPhone || null,
        lastConnectedAt: salon.whatsappLastConnectedAt || null,
        instanceName,
        preferences,
        automations,
        connected: connectRes.status === 'OPEN',
        state:
          connectRes.status === 'OPEN'
            ? 'open'
            : connectRes.status === 'CONNECTING'
            ? 'connecting'
            : 'close',
        qrcodeBase64: connectRes.qrCodeBase64 || undefined,
        pairingCode: connectRes.pairingCode || undefined,
        message: connectRes.message,
      };
    }

    const stateRes = await evolutionClient.getConnectionState(instanceName);

    let syncedStatus: WhatsAppInstanceStatus = stateRes.mappedStatus;
    if (stateRes.notFound) {
      syncedStatus = 'DISCONNECTED';
    } else if (
      stateRes.state === 'offline' &&
      (salon.whatsappStatus === 'DISCONNECTED' || !salon.whatsappStatus)
    ) {
      syncedStatus = 'DISCONNECTED';
    }

    let realConnectedPhone: string | null = stateRes.phone || null;
    if (syncedStatus === 'OPEN') {
      const details = await evolutionClient.getInstanceDetails(instanceName);
      if (details.phone) {
        realConnectedPhone = details.phone;
      }
    }

    const syncedPhone =
      syncedStatus === 'OPEN'
        ? realConnectedPhone || salon.whatsappPhone || null
        : syncedStatus === 'DISCONNECTED'
        ? null
        : salon.whatsappPhone || null;

    const syncedLastConnected =
      syncedStatus === 'OPEN'
        ? salon.whatsappLastConnectedAt || new Date().toISOString()
        : salon.whatsappLastConnectedAt || null;

    if (
      salon.whatsappStatus !== syncedStatus ||
      salon.whatsappPhone !== (syncedPhone || undefined) ||
      salon.whatsappInstanceName !== instanceName
    ) {
      this.persistSalonWhatsAppFields(salon, {
        whatsappInstanceName: instanceName,
        whatsappStatus: syncedStatus,
        whatsappPhone: syncedPhone || undefined,
        whatsappLastConnectedAt: syncedLastConnected || undefined,
      });
    }

    return {
      status: syncedStatus,
      phone: syncedPhone,
      lastConnectedAt: syncedLastConnected,
      instanceName,
      preferences,
      automations,
      connected: syncedStatus === 'OPEN',
      state: stateRes.state,
      message: stateRes.message,
    };
  }

  /**
   * GET /api/notifications/whatsapp/automations
   */
  public getAutomationsConfig(salonId?: string): {
    automations: WhatsAppAutomations;
    defaults: WhatsAppAutomations;
    preferences: WhatsAppPreferences;
  } {
    const salon = this.resolveSalon(salonId);
    return {
      automations: this.getSalonAutomations(salon),
      defaults: getDefaultWhatsAppAutomations(),
      preferences: this.getSalonPreferences(salon),
    };
  }

  /**
   * POST /api/notifications/whatsapp/test
   */
  public async sendTestMessage(
    dto: TestWhatsAppDTO,
    userId = 'system',
    ip?: string
  ): Promise<{
    sent: boolean;
    phone: string;
    instanceName: string;
    messageId?: string;
    fallbackWaMeUrl: string;
    error?: string;
  }> {
    const salon = this.resolveSalon(dto.salonId);
    const instanceName = this.getSalonInstanceName(salon.id);
    const formattedPhone = formatBrazilianWhatsAppNumber(dto.phone);

    const testMessage = [
      `✅ *Teste de Conexão AgendaFlow*`,
      ``,
      `Olá! Esta é uma mensagem automática de teste enviada pelo painel do *${salon.businessName}*.`,
      `Sua instância (*${instanceName}*) está conectada e pronta para enviar confirmações e lembretes aos clientes! ✨`,
    ].join('\n');

    const result = await this.sendMessage(
      {
        salonId: salon.id,
        phone: formattedPhone,
        message: testMessage,
      },
      userId,
      ip
    );

    return {
      sent: result.sent,
      phone: formattedPhone,
      instanceName,
      messageId: result.messageId,
      fallbackWaMeUrl: result.fallbackWaMeUrl,
      error: result.error,
    };
  }

  /**
   * PATCH /api/notifications/whatsapp/preferences (e /whatsapp/automations)
   * Salva tanto preferências rápidas quanto os 5 gatilhos e templates customizados.
   */
  public async updatePreferences(
    dto: UpdateWhatsAppPreferencesDTO,
    userId = 'system',
    ip?: string
  ): Promise<{
    preferences: WhatsAppPreferences;
    automations: WhatsAppAutomations;
    message: string;
  }> {
    const salon = this.resolveSalon(dto.salonId);
    const currentPrefs = this.getSalonPreferences(salon);
    const currentAutomations = this.getSalonAutomations(salon);

    // Mescla automations recebidas com as atuais
    const incomingAuto = dto.automations;
    const nextAutomations: WhatsAppAutomations = {
      bookingReceived: {
        enabled:
          incomingAuto?.bookingReceived?.enabled ?? currentAutomations.bookingReceived.enabled,
        template:
          incomingAuto?.bookingReceived?.template?.trim() ||
          currentAutomations.bookingReceived.template,
      },
      bookingConfirmed: {
        enabled:
          incomingAuto?.bookingConfirmed?.enabled ??
          dto.whatsappAutoConfirm ??
          currentAutomations.bookingConfirmed.enabled,
        template:
          incomingAuto?.bookingConfirmed?.template?.trim() ||
          currentAutomations.bookingConfirmed.template,
      },
      bookingCanceled: {
        enabled:
          incomingAuto?.bookingCanceled?.enabled ??
          dto.whatsappAutoConfirm ??
          currentAutomations.bookingCanceled.enabled,
        template:
          incomingAuto?.bookingCanceled?.template?.trim() ||
          currentAutomations.bookingCanceled.template,
      },
      appointmentReminder: {
        enabled:
          incomingAuto?.appointmentReminder?.enabled ??
          dto.whatsappReminderEnabled ??
          currentAutomations.appointmentReminder.enabled,
        template:
          incomingAuto?.appointmentReminder?.template?.trim() ||
          currentAutomations.appointmentReminder.template,
      },
      postServiceThanks: {
        enabled:
          incomingAuto?.postServiceThanks?.enabled ??
          currentAutomations.postServiceThanks.enabled,
        template:
          incomingAuto?.postServiceThanks?.template?.trim() ||
          currentAutomations.postServiceThanks.template,
      },
    };

    const updatedPrefs: WhatsAppPreferences = {
      whatsappAutoConfirm:
        dto.whatsappAutoConfirm !== undefined
          ? dto.whatsappAutoConfirm
          : nextAutomations.bookingConfirmed.enabled || nextAutomations.bookingCanceled.enabled,
      whatsappReminderEnabled:
        dto.whatsappReminderEnabled !== undefined
          ? dto.whatsappReminderEnabled
          : nextAutomations.appointmentReminder.enabled,
      whatsappReminderHours:
        dto.whatsappReminderHours !== undefined
          ? this.normalizeReminderHours(dto.whatsappReminderHours)
          : currentPrefs.whatsappReminderHours,
    };

    this.persistSalonWhatsAppFields(salon, {
      whatsappAutoConfirm: updatedPrefs.whatsappAutoConfirm,
      whatsappReminderEnabled: updatedPrefs.whatsappReminderEnabled,
      whatsappReminderHours: updatedPrefs.whatsappReminderHours,
      whatsappAutomations: nextAutomations,
    });

    auditService.record({
      userId,
      salonId: salon.id,
      action: 'WHATSAPP_PREFERENCES_UPDATED',
      targetId: salon.id,
      ip,
      details: `Gatilhos e mensagens de WhatsApp atualizados (lembrete: ${updatedPrefs.whatsappReminderHours}h, recebimento=${nextAutomations.bookingReceived.enabled}, confirmado=${nextAutomations.bookingConfirmed.enabled}, cancelado=${nextAutomations.bookingCanceled.enabled}, lembrete=${nextAutomations.appointmentReminder.enabled}, posAtendimento=${nextAutomations.postServiceThanks.enabled}).`,
    });

    return {
      preferences: updatedPrefs,
      automations: nextAutomations,
      message: 'Automações e templates de mensagens salvos com sucesso.',
    };
  }

  /**
   * POST /api/notifications/whatsapp/disconnect
   */
  public async disconnectInstance(
    salonId?: string,
    userId = 'system',
    ip?: string
  ): Promise<{ status: WhatsAppInstanceStatus; instanceName: string; message: string }> {
    const salon = this.resolveSalon(salonId);
    const instanceName = this.getSalonInstanceName(salon.id);

    await evolutionClient.logoutInstance(instanceName);

    this.persistSalonWhatsAppFields(salon, {
      whatsappInstanceName: instanceName,
      whatsappStatus: 'DISCONNECTED',
      whatsappPhone: undefined,
    });

    auditService.record({
      userId,
      salonId: salon.id,
      action: 'WHATSAPP_INSTANCE_DISCONNECTED',
      targetId: instanceName,
      ip,
      details: `WhatsApp desconectado manualmente pelo usuário para a instância ${instanceName}.`,
    });

    return {
      status: 'DISCONNECTED',
      instanceName,
      message: 'WhatsApp desconectado com sucesso. O modo fallback via wa.me permanece ativo.',
    };
  }

  /**
   * POST /api/notifications/whatsapp/reset
   */
  public async resetInstance(
    salonId?: string,
    userId = 'system',
    ip?: string
  ): Promise<{ status: WhatsAppInstanceStatus; instanceName: string; message: string }> {
    const salon = this.resolveSalon(salonId);
    const instanceName = this.getSalonInstanceName(salon.id);

    await evolutionClient.logoutInstance(instanceName).catch(() => {});
    await evolutionClient.deleteInstance(instanceName).catch(() => {});

    this.persistSalonWhatsAppFields(salon, {
      whatsappInstanceName: instanceName,
      whatsappStatus: 'DISCONNECTED',
      whatsappPhone: undefined,
    });

    auditService.record({
      userId,
      salonId: salon.id,
      action: 'WHATSAPP_INSTANCE_RESET',
      targetId: instanceName,
      ip,
      details: `Sessão WhatsApp reiniciada (logout + delete) para a instância ${instanceName}.`,
    });

    return {
      status: 'DISCONNECTED',
      instanceName,
      message: 'Sessão reiniciada e limpa com sucesso.',
    };
  }

  public async sendMessage(
    dto: SendWhatsAppMessageDTO,
    userId = 'system',
    ip?: string
  ): Promise<{
    sent: boolean;
    instanceName: string;
    fallbackWaMeUrl: string;
    messageId?: string;
    error?: string;
  }> {
    const instanceName = this.getSalonInstanceName(dto.salonId);
    const formattedPhone = formatBrazilianWhatsAppNumber(dto.phone);
    const fallbackWaMeUrl = this.buildFallbackWaMeUrl(formattedPhone, dto.message);
    const result = await evolutionClient.sendText(instanceName, formattedPhone, dto.message);

    if (result.sent) {
      auditService.record({
        userId,
        salonId: dto.salonId,
        action: 'WHATSAPP_MESSAGE_SENT',
        targetId: dto.appointmentId || formattedPhone.slice(-4),
        ip,
        details: `Mensagem WhatsApp enviada via Evolution API (${instanceName}).`,
      });
    }

    return {
      sent: result.sent,
      instanceName,
      fallbackWaMeUrl,
      messageId: result.messageId,
      error: result.error,
    };
  }

  private buildTemplateVars(appointment: Appointment, salon: UserProfile) {
    return {
      cliente: appointment.clientName,
      salao: salon.businessName || 'AgendaFlow',
      servico: appointment.serviceName,
      profissional: appointment.professionalName || salon.name || 'Equipe Especializada',
      data: appointment.date,
      hora: appointment.startTime,
      valor: appointment.finalAmount ?? appointment.servicePrice ?? 0,
    };
  }

  /**
   * Gatilho 1: bookingReceived — Quando o cliente solicita um horário na página pública (PENDENTE).
   */
  public async notifyBookingReceived(appointment: Appointment): Promise<void> {
    if (appointment.status !== 'PENDENTE') return;

    const salon = this.resolveSalon(appointment.salonId);
    const automations = this.getSalonAutomations(salon);

    if (!automations.bookingReceived.enabled) {
      return;
    }

    const message = renderWhatsAppTemplate(
      automations.bookingReceived.template,
      this.buildTemplateVars(appointment, salon)
    );

    await this.sendMessage(
      {
        salonId: salon.id,
        appointmentId: appointment.id,
        phone: appointment.clientPhone,
        message,
      },
      'system_booking_received'
    );
  }

  /**
   * Gatilhos 2, 3 e 5:
   * - bookingConfirmed: Ao aprovar na triagem (CONFIRMADO)
   * - bookingCanceled: Ao cancelar agendamento (CANCELADO)
   * - postServiceThanks: Ao concluir no Checkout (CONCLUIDO)
   */
  public async notifyAppointmentStatusChange(appointment: Appointment): Promise<void> {
    const salon = this.resolveSalon(appointment.salonId);
    const prefs = this.getSalonPreferences(salon);
    const automations = this.getSalonAutomations(salon);
    const vars = this.buildTemplateVars(appointment, salon);

    let messageToSend: string | null = null;

    if (appointment.status === 'CONFIRMADO') {
      if (!prefs.whatsappAutoConfirm || !automations.bookingConfirmed.enabled) return;
      messageToSend = renderWhatsAppTemplate(automations.bookingConfirmed.template, vars);
    } else if (appointment.status === 'CANCELADO') {
      if (!prefs.whatsappAutoConfirm || !automations.bookingCanceled.enabled) return;
      messageToSend = renderWhatsAppTemplate(automations.bookingCanceled.template, vars);
    } else if (appointment.status === 'CONCLUIDO') {
      if (!automations.postServiceThanks.enabled) return;
      messageToSend = renderWhatsAppTemplate(automations.postServiceThanks.template, vars);
    } else {
      return;
    }

    if (!messageToSend) return;

    const res = await this.sendMessage(
      {
        salonId: salon.id,
        appointmentId: appointment.id,
        phone: appointment.clientPhone,
        message: messageToSend,
      },
      'system_auto'
    );

    if (res.sent && (appointment.status === 'CONFIRMADO' || appointment.status === 'CANCELADO')) {
      const nowIso = new Date().toISOString();
      db.updateAppointment(appointment.id, { confirmationSentAt: nowIso });
      prisma.appointment
        .updateMany({
          where: { id: appointment.id },
          data: { confirmationSentAt: new Date(nowIso) },
        })
        .catch(() => {});
    }
  }

  /**
   * Gatilho 4: appointmentReminder — Worker que verifica agendamentos CONFIRMADO dentro da janela
   * individual whatsappReminderHours de cada salão e envia usando o template customizado.
   */
  public async processPendingReminders(): Promise<{ checked: number; sentCount: number }> {
    const defaultLeadHours = Number(process.env.WHATSAPP_REMINDER_LEAD_HOURS) || 2;
    const now = new Date();

    const candidates = db
      .getAppointments()
      .filter((a) => a.status === 'CONFIRMADO' && !a.reminderSentAt && !a.deletedAt);

    let sentCount = 0;

    for (const app of candidates) {
      const salon = this.resolveSalon(app.salonId);
      const prefs = this.getSalonPreferences(salon);
      const automations = this.getSalonAutomations(salon);

      if (!prefs.whatsappReminderEnabled || !automations.appointmentReminder.enabled) {
        continue;
      }

      const salonLeadHours = prefs.whatsappReminderHours || defaultLeadHours;
      const windowEnd = new Date(now.getTime() + salonLeadHours * 60 * 60 * 1000);

      const [year, month, day] = app.date.split('-').map(Number);
      const [hours, minutes] = app.startTime.split(':').map(Number);
      const appDateTime = new Date(year, month - 1, day, hours || 0, minutes || 0, 0);

      if (appDateTime >= now && appDateTime <= windowEnd) {
        const reminderText = renderWhatsAppTemplate(
          automations.appointmentReminder.template,
          this.buildTemplateVars(app, salon)
        );

        const nowDate = new Date();
        const nowIso = nowDate.toISOString();
        db.updateAppointment(app.id, { reminderSentAt: nowIso });
        await prisma.appointment
          .updateMany({
            where: { id: app.id, reminderSentAt: null },
            data: { reminderSentAt: nowDate },
          })
          .catch(() => {});

        const sendRes = await this.sendMessage(
          {
            salonId: salon.id,
            appointmentId: app.id,
            phone: app.clientPhone,
            message: reminderText,
          },
          'reminder_scheduler'
        );

        if (sendRes.sent) {
          sentCount++;
        }
      }
    }

    return { checked: candidates.length, sentCount };
  }

  public startReminderScheduler(): void {
    if (this.reminderTimer) return;
    const TEN_MINUTES_MS = 10 * 60 * 1000;
    this.reminderTimer = setInterval(() => {
      this.processPendingReminders().catch((err) => {
        console.warn('[Reminder Scheduler] Erro ao processar lembretes WhatsApp:', err);
      });
    }, TEN_MINUTES_MS);

    if (typeof this.reminderTimer.unref === 'function') {
      this.reminderTimer.unref();
    }
  }

  private findSalonByInstance(
    instanceName?: string,
    explicitSalonId?: string
  ): UserProfile | undefined {
    const salons = db.getSalons();
    if (explicitSalonId) {
      const byId = salons.find((s) => s.id === explicitSalonId);
      if (byId) return byId;
    }
    if (instanceName) {
      const byInstance = salons.find(
        (s) =>
          s.whatsappInstanceName === instanceName ||
          s.evolutionInstanceName === instanceName ||
          `agendaflow-${s.id}` === instanceName
      );
      if (byInstance) return byInstance;

      if (instanceName.startsWith('agendaflow-')) {
        const extractedId = instanceName.replace(/^agendaflow-/, '');
        const byExtracted = salons.find((s) => s.id === extractedId);
        if (byExtracted) return byExtracted;
      }
    }
    return undefined;
  }

  public async handleIncomingWebhook(
    payload: WhatsAppWebhookDTO,
    ip?: string
  ): Promise<{
    processed: boolean;
    event?: string;
    salonId?: string;
    appointmentId?: string;
    newStatus?: 'CONFIRMADO' | 'CANCELADO';
    whatsappStatus?: WhatsAppInstanceStatus;
    message: string;
  }> {
    const eventName = (payload.event || '').toUpperCase().replace(/\./g, '_');
    const instanceName = payload.instance || payload.data?.instance;
    const matchedSalon = this.findSalonByInstance(instanceName, payload.salonId);

    if (
      eventName === 'CONNECTION_UPDATE' ||
      (!payload.data?.message && !payload.text && payload.data?.state)
    ) {
      if (!matchedSalon) {
        return {
          processed: false,
          event: 'CONNECTION_UPDATE',
          message: `Salão não identificado para a instância '${instanceName || 'desconhecida'}'.`,
        };
      }

      const rawState = String(payload.data?.state || '').toLowerCase();
      let newWaStatus: WhatsAppInstanceStatus = 'DISCONNECTED';
      if (rawState === 'open') {
        newWaStatus = 'OPEN';
      } else if (rawState === 'connecting') {
        newWaStatus = 'CONNECTING';
      } else if (rawState === 'close' || rawState === 'closed' || rawState === 'refused') {
        newWaStatus = 'DISCONNECTED';
      } else {
        newWaStatus = 'ERROR';
      }

      const extractedPhone =
        extractPhoneFromJid(
          payload.data?.ownerJid || payload.data?.wuid || payload.data?.number || payload.phone
        ) || matchedSalon.whatsappPhone;

      const nowIso = new Date().toISOString();
      this.persistSalonWhatsAppFields(matchedSalon, {
        whatsappInstanceName:
          instanceName || matchedSalon.whatsappInstanceName || `agendaflow-${matchedSalon.id}`,
        whatsappStatus: newWaStatus,
        whatsappPhone:
          newWaStatus === 'OPEN'
            ? extractedPhone
            : newWaStatus === 'DISCONNECTED'
            ? undefined
            : matchedSalon.whatsappPhone,
        whatsappLastConnectedAt:
          newWaStatus === 'OPEN' ? nowIso : matchedSalon.whatsappLastConnectedAt,
      });

      return {
        processed: true,
        event: 'CONNECTION_UPDATE',
        salonId: matchedSalon.id,
        whatsappStatus: newWaStatus,
        message: `Status da instância '${instanceName}' atualizado para ${newWaStatus}.`,
      };
    }

    if (payload.data?.key?.fromMe === true) {
      return { processed: false, message: 'Mensagem enviada pelo próprio salão (fromMe) ignorada.' };
    }

    const remoteJid = payload.data?.key?.remoteJid || payload.phone || '';
    if (remoteJid.includes('@g.us')) {
      return { processed: false, message: 'Mensagem de grupo (@g.us) ignorada.' };
    }

    const rawPhoneDigits = remoteJid.split('@')[0].replace(/\D/g, '');
    const rawText = (
      payload.data?.message?.conversation ||
      payload.data?.message?.extendedTextMessage?.text ||
      payload.text ||
      ''
    )
      .trim()
      .toUpperCase();

    if (!rawPhoneDigits || !rawText) {
      return { processed: false, message: 'Payload de webhook sem telefone ou texto de comando.' };
    }

    let targetStatus: 'CONFIRMADO' | 'CANCELADO' | null = null;
    if (rawText === '1' || rawText === 'CONFIRMAR' || rawText === 'SIM') {
      targetStatus = 'CONFIRMADO';
    } else if (rawText === '2' || rawText === 'CANCELAR') {
      targetStatus = 'CANCELADO';
    }

    if (!targetStatus) {
      return {
        processed: false,
        message: 'Texto recebido não corresponde a um comando de confirmação (1) ou cancelamento (2).',
      };
    }

    const targetSalonId = matchedSalon?.id || payload.salonId;
    const last8Digits = rawPhoneDigits.slice(-8);

    const activeApps = db
      .getAppointments()
      .filter((a) => {
        if (a.deletedAt) return false;
        if (a.status !== 'PENDENTE' && a.status !== 'CONFIRMADO') return false;
        if (targetSalonId && a.salonId && a.salonId !== targetSalonId) return false;
        const appDigits = a.clientPhone.replace(/\D/g, '');
        return appDigits.endsWith(last8Digits) || rawPhoneDigits.endsWith(appDigits.slice(-8));
      })
      .sort((a, b) => {
        const cmp = a.date.localeCompare(b.date);
        return cmp !== 0 ? cmp : a.startTime.localeCompare(b.startTime);
      });

    if (activeApps.length === 0) {
      return {
        processed: false,
        message: 'Nenhum agendamento ativo encontrado para o número remetente.',
      };
    }

    const targetApp = activeApps[0];
    const nowIso = new Date().toISOString();

    db.updateAppointment(targetApp.id, {
      status: targetStatus,
      confirmationSentAt: nowIso,
    });

    await prisma.appointment
      .updateMany({
        where: { id: targetApp.id },
        data: {
          status: targetStatus,
          confirmationSentAt: new Date(nowIso),
        },
      })
      .catch(() => {});

    auditService.record({
      userId: 'whatsapp_webhook',
      salonId: targetApp.salonId,
      action: 'WHATSAPP_WEBHOOK_STATUS_UPDATE',
      targetId: targetApp.id,
      ip,
      details: `Cliente (${targetApp.clientName}) respondeu "${rawText}" via WhatsApp. Status atualizado para ${targetStatus}.`,
    });

    return {
      processed: true,
      event: 'MESSAGES_UPSERT',
      salonId: targetApp.salonId,
      appointmentId: targetApp.id,
      newStatus: targetStatus,
      message: `Agendamento '${targetApp.id}' atualizado automaticamente para ${targetStatus} via Webhook WhatsApp.`,
    };
  }
}

export const notificationsService = new NotificationsService();
