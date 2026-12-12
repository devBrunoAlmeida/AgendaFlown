import fs from 'fs';
import path from 'path';
import {
  UserProfile,
  BusinessHour,
  ScheduleBlock,
  ServiceItem,
  Appointment,
  Transaction,
  Professional,
  UserAccount,
  SubscriptionDetails,
  SubscriptionPlanPricing,
  DailyCashClosing,
  PlatformSettings,
  DiscountVoucher,
  AuditLog,
  CommissionRecord,
  CommissionPayout,
} from '../src/types';

import {
  seedSalons,
  seedProfessionals,
  seedBusinessHours,
  seedScheduleBlocks,
  seedServices,
  seedAppointments,
  seedTransactions,
  seedDailyClosings,
  seedAccounts,
  seedSubscription,
  seedPlatformSettings,
  seedVouchers,
} from '../src/lib/storage';
import { mergeWhatsAppAutomations } from './modules/notifications/whatsapp-templates';
import { prisma } from './lib/prisma';

export interface DatabaseSchema {
  salons: UserProfile[];
  professionals: Professional[];
  businessHours: BusinessHour[];
  scheduleBlocks: ScheduleBlock[];
  services: ServiceItem[];
  appointments: Appointment[];
  transactions: Transaction[];
  dailyClosings: DailyCashClosing[];
  accounts: UserAccount[];
  subscription: SubscriptionDetails;
  platformSettings: PlatformSettings;
  vouchers: DiscountVoucher[];
  auditLogs: AuditLog[];
  commissionRecords: CommissionRecord[];
  commissionPayouts: CommissionPayout[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'database.json');

function ensureDataDir(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function getDefaultData(): DatabaseSchema {
  return {
    salons: seedSalons,
    professionals: seedProfessionals,
    businessHours: seedBusinessHours,
    scheduleBlocks: seedScheduleBlocks,
    services: seedServices,
    appointments: seedAppointments,
    transactions: seedTransactions,
    dailyClosings: seedDailyClosings,
    accounts: seedAccounts,
    subscription: seedSubscription,
    platformSettings: seedPlatformSettings,
    vouchers: seedVouchers,
    auditLogs: [],
    commissionRecords: [],
    commissionPayouts: [],
  };
}

export class Database {
  private static instance: Database;
  private data: DatabaseSchema;

  private constructor() {
    ensureDataDir();
    this.data = this.load();
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        // Ensure all collections exist in case of migrations
        const defaults = getDefaultData();
        const loadedAccounts: UserAccount[] = parsed.accounts || defaults.accounts;
        let accountsChanged = false;
        defaults.accounts.forEach((seedAcc) => {
          if (!loadedAccounts.some((a) => a.email.toLowerCase().trim() === seedAcc.email.toLowerCase().trim())) {
            loadedAccounts.unshift(seedAcc);
            accountsChanged = true;
          }
        });

        const rawSalons: UserProfile[] = parsed.salons || defaults.salons;
        const normalizedSalons: UserProfile[] = rawSalons.map((salon) => ({
          ...salon,
          whatsappInstanceName: salon.whatsappInstanceName || salon.evolutionInstanceName || `agendaflow-${salon.id}`,
          whatsappStatus: salon.whatsappStatus || (salon.whatsappConnected ? 'OPEN' : 'DISCONNECTED'),
          whatsappAutoConfirm: salon.whatsappAutoConfirm ?? true,
          whatsappReminderEnabled: salon.whatsappReminderEnabled ?? true,
          whatsappReminderHours: salon.whatsappReminderHours ?? 2,
          whatsappAutomations: mergeWhatsAppAutomations(salon.whatsappAutomations, {
            whatsappAutoConfirm: salon.whatsappAutoConfirm,
            whatsappReminderEnabled: salon.whatsappReminderEnabled,
          }),
        }));

        const rawTransactions: Transaction[] = parsed.transactions || defaults.transactions;
        const normalizedTransactions: Transaction[] = rawTransactions.map((tx) => ({
          ...tx,
          status: tx.status || (tx.deletedAt ? 'ESTORNADO' : 'ATIVO'),
          reversedAt: tx.reversedAt || tx.deletedAt,
          reversedBy: tx.reversedBy || tx.deletedByUserId,
          reversalReason:
            tx.reversalReason || (tx.deletedAt ? 'Estorno registrado anteriormente' : undefined),
        }));

        const loadedSchema: DatabaseSchema = {
          salons: normalizedSalons,
          professionals: parsed.professionals || defaults.professionals,
          businessHours: parsed.businessHours || defaults.businessHours,
          scheduleBlocks: parsed.scheduleBlocks || defaults.scheduleBlocks,
          services: parsed.services || defaults.services,
          appointments: parsed.appointments || defaults.appointments,
          transactions: normalizedTransactions,
          dailyClosings: parsed.dailyClosings || defaults.dailyClosings,
          accounts: loadedAccounts,
          subscription: parsed.subscription || defaults.subscription,
          platformSettings: parsed.platformSettings || defaults.platformSettings,
          vouchers: parsed.vouchers || defaults.vouchers,
          auditLogs: parsed.auditLogs || [],
          commissionRecords: parsed.commissionRecords || [],
          commissionPayouts: parsed.commissionPayouts || [],
        };

        if (accountsChanged) {
          this.persist(loadedSchema);
        }

        return loadedSchema;
      }
    } catch (err) {
      console.error('Error loading database.json, initializing defaults:', err);
    }

    const initial = getDefaultData();
    this.persist(initial);
    return initial;
  }

  private persist(data: DatabaseSchema): void {
    try {
      if (ensureDataDir()) {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
      }
    } catch {
      // Em containers efêmeros/read-only onde data/database.json não pode ser gravado,
      // o PostgreSQL (via Prisma) segue como fonte primária sem interromper a execução.
    }
  }

  /**
   * Hidrata o cache em memória a partir do PostgreSQL (Prisma) na inicialização do container.
   * Garante que em produção (onde data/database.json pode não existir no container) os dados
   * persistidos no PostgreSQL sejam carregados como fonte primária da verdade.
   */
  public async hydrateFromPrisma(): Promise<void> {
    const [
      pgSalons,
      pgAccounts,
      pgProfessionals,
      pgServices,
      pgBusinessHours,
      pgBlocks,
      pgAppointments,
      pgTransactions,
      pgClosings,
      pgVouchers,
      pgAuditLogs,
      pgCommRecords,
      pgCommPayouts,
    ] = await Promise.all([
      prisma.salon.findMany(),
      prisma.userAccount.findMany(),
      prisma.professional.findMany(),
      prisma.service.findMany(),
      prisma.businessHour.findMany({ orderBy: { dayOfWeek: 'asc' } }),
      prisma.scheduleBlock.findMany(),
      prisma.appointment.findMany(),
      prisma.transaction.findMany(),
      prisma.dailyCashClosing.findMany(),
      prisma.discountVoucher.findMany(),
      prisma.auditLog.findMany(),
      prisma.commissionRecord.findMany(),
      prisma.commissionPayout.findMany(),
    ]);

    if (pgSalons.length > 0) {
      this.data.salons = pgSalons.map((s) => ({
        id: s.id,
        name: s.name,
        businessName: s.businessName,
        businessType: s.businessType || undefined,
        slug: s.slug,
        profession: s.profession,
        phone: s.phone,
        email: s.email,
        address: s.address,
        city: s.city,
        avatarUrl: s.avatarUrl || undefined,
        coverUrl: s.coverUrl || undefined,
        bio: s.bio,
        pixKey: s.pixKey || undefined,
        primaryColor: s.primaryColor || '#10b981',
        secondaryColor: s.secondaryColor || '#0f766e',
        ownerUserId: s.ownerUserId || undefined,
        whatsappInstanceName: s.whatsappInstanceName || `agendaflow-${s.id}`,
        whatsappStatus: (s.whatsappStatus as any) || 'DISCONNECTED',
        whatsappPhone: s.whatsappPhone || undefined,
        whatsappAutoConfirm: s.whatsappAutoConfirm ?? true,
        whatsappReminderEnabled: s.whatsappReminderEnabled ?? true,
        whatsappReminderHours: s.whatsappReminderHours ?? 2,
        whatsappLastConnectedAt: s.whatsappLastConnectedAt
          ? s.whatsappLastConnectedAt.toISOString()
          : undefined,
        whatsappAutomations: mergeWhatsAppAutomations(s.whatsappAutomations as any, {
          whatsappAutoConfirm: s.whatsappAutoConfirm,
          whatsappReminderEnabled: s.whatsappReminderEnabled,
        }),
        whatsappConnected: s.whatsappStatus === 'OPEN' || s.whatsappConnected,
      }));
    }

    if (pgAccounts.length > 0) {
      const mergedAccounts: UserAccount[] = pgAccounts.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        password: a.password,
        role: a.role,
        avatarUrl: a.avatarUrl || undefined,
        phone: a.phone || undefined,
        professionalId: a.professionalId || undefined,
        salonId: a.salonId || undefined,
        createdAt: a.createdAt,
      }));
      seedAccounts.forEach((seedAcc) => {
        if (
          !mergedAccounts.some(
            (acc) => acc.email.toLowerCase().trim() === seedAcc.email.toLowerCase().trim()
          )
        ) {
          mergedAccounts.unshift(seedAcc);
        }
      });
      this.data.accounts = mergedAccounts;
    }

    if (pgProfessionals.length > 0) {
      this.data.professionals = pgProfessionals.map((p) => ({
        id: p.id,
        salonId: p.salonId || undefined,
        name: p.name,
        role: p.role,
        phone: p.phone || undefined,
        email: p.email || undefined,
        avatarUrl: p.avatarUrl || undefined,
        bio: p.bio || undefined,
        services: p.services,
        isActive: p.isActive,
        color: p.color,
        serviceCommissionRate: p.serviceCommissionRate,
        productCommissionRate: p.productCommissionRate,
      }));
    }

    if (pgServices.length > 0) {
      this.data.services = pgServices.map((s) => ({
        id: s.id,
        salonId: s.salonId || undefined,
        name: s.name,
        description: s.description,
        durationMinutes: s.durationMinutes,
        price: s.price,
        category: s.category,
        isActive: s.isActive,
        color: s.color || undefined,
      }));
    }

    if (pgBusinessHours.length > 0) {
      this.data.businessHours = pgBusinessHours.map((bh) => ({
        id: bh.id,
        dayOfWeek: bh.dayOfWeek,
        isOpen: bh.isOpen,
        startTime: bh.startTime,
        endTime: bh.endTime,
        hasBreak: bh.hasBreak,
        breakStart: bh.breakStart || undefined,
        breakEnd: bh.breakEnd || undefined,
      }));
    }

    if (pgBlocks.length > 0) {
      this.data.scheduleBlocks = pgBlocks.map((b) => ({
        id: b.id,
        salonId: b.salonId || undefined,
        professionalId: b.professionalId || undefined,
        title: b.title,
        date: b.date,
        startTime: b.startTime,
        endTime: b.endTime,
        isAllDay: b.isAllDay,
        notes: b.notes || undefined,
      }));
    }

    if (pgAppointments.length > 0) {
      this.data.appointments = pgAppointments.map((a) => ({
        id: a.id,
        salonId: a.salonId || undefined,
        clientName: a.clientName,
        clientPhone: a.clientPhone,
        clientEmail: a.clientEmail || undefined,
        serviceId: a.serviceId,
        serviceName: a.serviceName,
        serviceDuration: a.serviceDuration,
        servicePrice: a.servicePrice,
        professionalId: a.professionalId || undefined,
        professionalName: a.professionalName || undefined,
        date: a.date,
        startTime: a.startTime,
        endTime: a.endTime,
        status: a.status,
        notes: a.notes || undefined,
        lgpdConsent: a.lgpdConsent ?? true,
        lgpdConsentAt: a.lgpdConsentAt || undefined,
        isAnonymized: a.isAnonymized ?? false,
        createdAt: a.createdAt,
        completedAt: a.completedAt || undefined,
        paymentMethod: a.paymentMethod || undefined,
        finalAmount: a.finalAmount ?? undefined,
        transactionId: a.transactionId || undefined,
        reminderSentAt: a.reminderSentAt ? a.reminderSentAt.toISOString() : undefined,
        confirmationSentAt: a.confirmationSentAt
          ? a.confirmationSentAt.toISOString()
          : undefined,
        deletedAt: a.deletedAt ? a.deletedAt.toISOString() : undefined,
        deletedByUserId: a.deletedByUserId || undefined,
      }));
    }

    if (pgTransactions.length > 0) {
      this.data.transactions = pgTransactions.map((t) => ({
        id: t.id,
        salonId: t.salonId || undefined,
        appointmentId: t.appointmentId || undefined,
        professionalId: t.professionalId || undefined,
        professionalName: t.professionalName || undefined,
        type: t.type,
        category: t.category,
        description: t.description,
        amount: t.amount,
        paymentMethod: t.paymentMethod || undefined,
        date: t.date,
        createdAt: t.createdAt,
        status: (t.status as any) || (t.deletedAt ? 'ESTORNADO' : 'ATIVO'),
        reversedAt: t.reversedAt
          ? t.reversedAt.toISOString()
          : t.deletedAt
          ? t.deletedAt.toISOString()
          : undefined,
        reversedBy: t.reversedBy || t.deletedByUserId || undefined,
        reversalReason: t.reversalReason || undefined,
        deletedAt: t.deletedAt ? t.deletedAt.toISOString() : undefined,
        deletedByUserId: t.deletedByUserId || undefined,
      }));
    }

    if (pgClosings.length > 0) {
      this.data.dailyClosings = pgClosings.map((c) => ({
        id: c.id,
        salonId: c.salonId || undefined,
        date: c.date,
        closedAt: c.closedAt,
        closedBy: c.closedBy,
        openingBalance: c.openingBalance,
        totalInflow: c.totalInflow,
        totalOutflow: c.totalOutflow,
        netBalance: c.netBalance,
        appointmentsCount: c.appointmentsCount,
        paymentBreakdown: (c.paymentBreakdown as any) || [],
        cashExpected: c.cashExpected,
        cashCounted: c.cashCounted,
        cashDifference: c.cashDifference,
        notes: c.notes || undefined,
        status: 'FECHADO',
      }));
    }

    if (pgVouchers.length > 0) {
      this.data.vouchers = pgVouchers.map((v) => ({
        id: v.id,
        code: v.code,
        description: v.description,
        discountType: v.discountType as any,
        discountValue: v.discountValue,
        maxUses: v.maxUses ?? undefined,
        usedCount: v.usedCount,
        validUntil: v.validUntil || undefined,
        isActive: v.isActive,
        createdAt: v.createdAt,
      }));
    }

    if (pgAuditLogs.length > 0) {
      this.data.auditLogs = pgAuditLogs.map((l) => ({
        id: l.id,
        timestamp: l.timestamp,
        userId: l.userId,
        salonId: l.salonId || undefined,
        action: l.action as any,
        targetId: l.targetId || undefined,
        ip: l.ip || undefined,
        details: l.details || undefined,
      }));
    }

    if (pgCommRecords.length > 0) {
      this.data.commissionRecords = pgCommRecords.map((r) => ({
        id: r.id,
        salonId: r.salonId || undefined,
        professionalId: r.professionalId,
        professionalName: r.professionalName || undefined,
        appointmentId: r.appointmentId || undefined,
        transactionId: r.transactionId || undefined,
        serviceAmount: r.serviceAmount,
        productAmount: r.productAmount,
        tipAmount: r.tipAmount,
        commissionAmount: r.commissionAmount,
        status: r.status,
        payoutId: r.payoutId || undefined,
        date: r.date,
        description: r.description || undefined,
        createdAt: r.createdAt,
      }));
    }

    if (pgCommPayouts.length > 0) {
      this.data.commissionPayouts = pgCommPayouts.map((p) => ({
        id: p.id,
        salonId: p.salonId || undefined,
        professionalId: p.professionalId,
        professionalName: p.professionalName || undefined,
        paidByUserId: p.paidByUserId,
        totalAmount: p.totalAmount,
        paymentMethod: p.paymentMethod,
        periodStart: p.periodStart,
        periodEnd: p.periodEnd,
        transactionId: p.transactionId || undefined,
        notes: p.notes || undefined,
        createdAt: p.createdAt,
      }));
    }

    this.persist(this.data);
  }

  public save(): void {
    this.persist(this.data);
  }

  // --- Salons ---
  public getSalons(): UserProfile[] {
    return this.data.salons;
  }

  public saveSalon(salon: UserProfile): UserProfile {
    const idx = this.data.salons.findIndex((s) => s.id === salon.id);
    if (idx >= 0) {
      this.data.salons[idx] = salon;
    } else {
      this.data.salons.push(salon);
    }
    this.save();
    return salon;
  }

  // --- Professionals ---
  public getProfessionals(): Professional[] {
    return this.data.professionals;
  }

  public saveProfessional(prof: Professional): Professional {
    const idx = this.data.professionals.findIndex((p) => p.id === prof.id);
    if (idx >= 0) {
      this.data.professionals[idx] = prof;
    } else {
      this.data.professionals.push(prof);
    }
    this.save();
    return prof;
  }

  public deleteProfessional(id: string): void {
    this.data.professionals = this.data.professionals.filter((p) => p.id !== id);
    this.save();
  }

  // --- Services ---
  public getServices(): ServiceItem[] {
    return this.data.services;
  }

  public saveService(service: ServiceItem): ServiceItem {
    const idx = this.data.services.findIndex((s) => s.id === service.id);
    if (idx >= 0) {
      this.data.services[idx] = service;
    } else {
      this.data.services.push(service);
    }
    this.save();
    return service;
  }

  public deleteService(id: string): void {
    this.data.services = this.data.services.filter((s) => s.id !== id);
    this.save();
  }

  // --- Business Hours ---
  public getBusinessHours(): BusinessHour[] {
    return this.data.businessHours;
  }

  public setBusinessHours(hours: BusinessHour[]): BusinessHour[] {
    this.data.businessHours = hours;
    this.save();
    return this.data.businessHours;
  }

  // --- Schedule Blocks ---
  public getScheduleBlocks(): ScheduleBlock[] {
    return this.data.scheduleBlocks;
  }

  public saveScheduleBlock(block: ScheduleBlock): ScheduleBlock {
    const idx = this.data.scheduleBlocks.findIndex((b) => b.id === block.id);
    if (idx >= 0) {
      this.data.scheduleBlocks[idx] = block;
    } else {
      this.data.scheduleBlocks.push(block);
    }
    this.save();
    return block;
  }

  public deleteScheduleBlock(id: string): void {
    this.data.scheduleBlocks = this.data.scheduleBlocks.filter((b) => b.id !== id);
    this.save();
  }

  // --- Appointments ---
  public getAppointments(filters?: {
    date?: string;
    status?: string;
    salonId?: string;
    includeDeleted?: boolean;
  }): Appointment[] {
    let list = this.data.appointments;
    if (!filters?.includeDeleted) {
      list = list.filter((a) => !a.deletedAt);
    }
    if (filters?.salonId) {
      list = list.filter((a) => !a.salonId || a.salonId === filters.salonId);
    }
    if (filters?.date) {
      list = list.filter((a) => a.date === filters.date);
    }
    if (filters?.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    return list.sort((a, b) => {
      const cmpDate = b.date.localeCompare(a.date);
      if (cmpDate !== 0) return cmpDate;
      return b.startTime.localeCompare(a.startTime);
    });
  }

  public createAppointment(appointment: Appointment): Appointment {
    this.data.appointments.unshift(appointment);
    this.save();
    return appointment;
  }

  public updateAppointment(id: string, updates: Partial<Appointment>): Appointment | null {
    const idx = this.data.appointments.findIndex((a) => a.id === id);
    if (idx < 0) return null;
    this.data.appointments[idx] = { ...this.data.appointments[idx], ...updates };
    this.save();
    return this.data.appointments[idx];
  }

  public deleteAppointment(id: string, deletedByUserId?: string): boolean {
    const idx = this.data.appointments.findIndex((a) => a.id === id && !a.deletedAt);
    if (idx >= 0) {
      this.data.appointments[idx] = {
        ...this.data.appointments[idx],
        deletedAt: new Date().toISOString(),
        deletedByUserId: deletedByUserId || 'system',
      };
      this.save();
      return true;
    }
    return false;
  }

  /**
   * LGPD - Art. 18: Direito à Eliminação e Anonimização de Dados Pessoais
   * Mantém o histórico contábil e de prestação de serviços do salão,
   * removendo integralmente dados identificáveis do titular (Nome, Telefone, E-mail e Notas sensíveis).
   */
  public anonymizeClientData(phoneDigits: string): { modifiedCount: number } {
    let count = 0;
    const cleanPhone = phoneDigits.replace(/\D/g, '');
    if (cleanPhone.length < 8) return { modifiedCount: 0 };

    this.data.appointments = this.data.appointments.map((app) => {
      const appPhoneClean = (app.clientPhone || '').replace(/\D/g, '');
      if (appPhoneClean.includes(cleanPhone) || cleanPhone.includes(appPhoneClean)) {
        count++;
        return {
          ...app,
          clientName: 'Cliente Anonimizado (LGPD)',
          clientPhone: '(00) 00000-0000',
          clientEmail: undefined,
          notes: 'Dados sensíveis e observações removidas conforme solicitação do titular (LGPD Art. 18).',
          isAnonymized: true,
        };
      }
      return app;
    });

    if (count > 0) {
      this.save();
    }
    return { modifiedCount: count };
  }

  // --- Transactions (Fluxo de Caixa) ---
  public getTransactions(filters?: {
    month?: string;
    type?: string;
    status?: 'ATIVO' | 'ESTORNADO' | 'ALL';
    salonId?: string;
    includeDeleted?: boolean;
  }): Transaction[] {
    let list = this.data.transactions.map((t) => ({
      ...t,
      status: t.status || (t.deletedAt ? 'ESTORNADO' : 'ATIVO'),
    }));
    if (filters?.salonId) {
      list = list.filter((t) => !t.salonId || t.salonId === filters.salonId);
    }
    if (filters?.month) {
      list = list.filter((t) => t.date.startsWith(filters.month!));
    }
    if (filters?.status && filters.status !== 'ALL') {
      list = list.filter((t) => (t.status || 'ATIVO') === filters.status);
    }
    if (filters?.type && filters.type !== 'ALL') {
      list = list.filter((t) => t.type === filters.type);
    }
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public createTransaction(tx: Transaction): Transaction {
    const normalized: Transaction = {
      ...tx,
      status: tx.status || 'ATIVO',
    };
    this.data.transactions.unshift(normalized);
    this.save();
    return normalized;
  }

  public reverseTransaction(
    id: string,
    params: { reversedBy: string; reversalReason: string; reversedAt?: string }
  ): Transaction | null {
    const idx = this.data.transactions.findIndex((t) => t.id === id);
    if (idx < 0) return null;
    const reversedAt = params.reversedAt || new Date().toISOString();
    this.data.transactions[idx] = {
      ...this.data.transactions[idx],
      status: 'ESTORNADO',
      reversedAt,
      reversedBy: params.reversedBy,
      reversalReason: params.reversalReason,
    };
    this.save();
    return this.data.transactions[idx];
  }

  public deleteTransaction(id: string, deletedByUserId?: string): boolean {
    const reversed = this.reverseTransaction(id, {
      reversedBy: deletedByUserId || 'system',
      reversalReason: 'Estorno solicitado via sistema',
    });
    return Boolean(reversed);
  }

  // --- Audit Logs (Trilha de Auditoria Imutável) ---
  public getAuditLogs(salonId?: string): AuditLog[] {
    let logs = this.data.auditLogs || [];
    if (salonId) {
      logs = logs.filter((l) => !l.salonId || l.salonId === salonId);
    }
    return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  public createAuditLog(entry: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    if (!this.data.auditLogs) {
      this.data.auditLogs = [];
    }
    const log: AuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.data.auditLogs.unshift(log);
    this.save();
    return log;
  }

  // --- Commissions & Payouts (v2.0) ---
  public getCommissionRecords(filters?: {
    salonId?: string;
    professionalId?: string;
    status?: 'PENDING' | 'PAID';
    startDate?: string;
    endDate?: string;
  }): CommissionRecord[] {
    let list = this.data.commissionRecords || [];
    if (filters?.salonId) {
      list = list.filter((r) => !r.salonId || r.salonId === filters.salonId);
    }
    if (filters?.professionalId) {
      list = list.filter((r) => r.professionalId === filters.professionalId);
    }
    if (filters?.status) {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.startDate) {
      list = list.filter((r) => r.date >= filters.startDate!);
    }
    if (filters?.endDate) {
      list = list.filter((r) => r.date <= filters.endDate!);
    }
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public saveCommissionRecord(record: CommissionRecord): CommissionRecord {
    if (!this.data.commissionRecords) {
      this.data.commissionRecords = [];
    }
    const existingIdx = this.data.commissionRecords.findIndex(
      (r) => r.id === record.id || (record.appointmentId && r.appointmentId === record.appointmentId)
    );
    if (existingIdx >= 0) {
      this.data.commissionRecords[existingIdx] = record;
    } else {
      this.data.commissionRecords.unshift(record);
    }
    this.save();
    return record;
  }

  public getCommissionPayouts(salonId?: string, professionalId?: string): CommissionPayout[] {
    let list = this.data.commissionPayouts || [];
    if (salonId) {
      list = list.filter((p) => !p.salonId || p.salonId === salonId);
    }
    if (professionalId) {
      list = list.filter((p) => p.professionalId === professionalId);
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public createCommissionPayout(payout: CommissionPayout, recordIds: string[]): CommissionPayout {
    if (!this.data.commissionPayouts) {
      this.data.commissionPayouts = [];
    }
    this.data.commissionPayouts.unshift(payout);
    const idSet = new Set(recordIds);
    this.data.commissionRecords = (this.data.commissionRecords || []).map((r) =>
      idSet.has(r.id) ? { ...r, status: 'PAID', payoutId: payout.id } : r
    );
    this.save();
    return payout;
  }

  // --- Daily Closings (Fechamentos Diários) ---
  public getDailyClosings(salonId?: string): DailyCashClosing[] {
    let list = this.data.dailyClosings;
    if (salonId) {
      list = list.filter((c) => !c.salonId || c.salonId === salonId);
    }
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public findDailyClosingByDate(date: string, salonId?: string): DailyCashClosing | null {
    return (
      this.data.dailyClosings.find(
        (c) => c.date === date && (!salonId || !c.salonId || c.salonId === salonId)
      ) || null
    );
  }

  public saveDailyClosing(closing: DailyCashClosing): DailyCashClosing {
    const idx = this.data.dailyClosings.findIndex(
      (c) =>
        c.date === closing.date &&
        (!closing.salonId || !c.salonId || c.salonId === closing.salonId)
    );
    if (idx >= 0) {
      this.data.dailyClosings[idx] = closing;
    } else {
      this.data.dailyClosings.unshift(closing);
    }
    this.save();
    return closing;
  }

  public deleteDailyClosing(id: string): boolean {
    const prevLen = this.data.dailyClosings.length;
    this.data.dailyClosings = this.data.dailyClosings.filter((c) => c.id !== id);
    if (this.data.dailyClosings.length !== prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- Subscription ---
  public getSubscription(): SubscriptionDetails {
    return this.data.subscription;
  }

  public saveSubscription(sub: SubscriptionDetails): SubscriptionDetails {
    this.data.subscription = sub;
    this.save();
    return sub;
  }

  public updateSubscription(updates: Partial<SubscriptionDetails>): SubscriptionDetails {
    this.data.subscription = {
      ...this.data.subscription,
      ...updates,
    };
    this.save();
    return this.data.subscription;
  }

  public calculateSubscriptionCost(
    salonsCount: number,
    professionalsCount: number,
    pricing: SubscriptionPlanPricing
  ) {
    const includedSalons = pricing.includedSalons || 1;
    const includedProfessionals = pricing.includedProfessionals || 1;
    const extraSalonsCount = Math.max(0, salonsCount - includedSalons);
    const extraProfessionalsCount = Math.max(0, professionalsCount - includedProfessionals);
    const extraSalonsCost = Number((extraSalonsCount * pricing.extraSalonPrice).toFixed(2));
    const extraProfessionalsCost = Number(
      (extraProfessionalsCount * pricing.extraProfessionalPrice).toFixed(2)
    );
    const totalMonthly = Number(
      (pricing.basePrice + extraSalonsCost + extraProfessionalsCost).toFixed(2)
    );

    return {
      basePrice: pricing.basePrice,
      extraSalonsCount,
      extraSalonsCost,
      extraSalonRate: pricing.extraSalonPrice,
      extraProfessionalsCount,
      extraProfessionalsCost,
      extraProfessionalRate: pricing.extraProfessionalPrice,
      totalMonthly,
    };
  }

  // --- Accounts & Auth ---
  public getAccounts(): UserAccount[] {
    return this.data.accounts;
  }

  public findAccountById(id: string): UserAccount | null {
    return this.data.accounts.find((a) => a.id === id) || null;
  }

  public findAccountByEmail(email: string): UserAccount | null {
    return (
      this.data.accounts.find((a) => a.email.toLowerCase().trim() === email.toLowerCase().trim()) ||
      null
    );
  }

  public createAccount(account: UserAccount): UserAccount {
    this.data.accounts.push(account);
    this.save();
    return account;
  }

  public updateAccount(id: string, updates: Partial<UserAccount>): UserAccount | null {
    const idx = this.data.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    this.data.accounts[idx] = { ...this.data.accounts[idx], ...updates };
    this.save();
    return this.data.accounts[idx];
  }

  // --- Platform Settings & Creator Control ---
  public getPlatformSettings(): PlatformSettings {
    return this.data.platformSettings;
  }

  public updatePlatformSettings(updates: Partial<PlatformSettings>): PlatformSettings {
    this.data.platformSettings = {
      ...this.data.platformSettings,
      ...updates,
      pricing: updates.pricing ? { ...this.data.platformSettings.pricing, ...updates.pricing } : this.data.platformSettings.pricing,
    };
    // Sync pricing with current subscription model
    if (updates.pricing) {
      this.data.subscription.pricing = { ...this.data.subscription.pricing, ...updates.pricing };
    }
    this.save();
    return this.data.platformSettings;
  }

  // --- Discount Vouchers ---
  public getVouchers(): DiscountVoucher[] {
    return this.data.vouchers;
  }

  public findVoucherByCode(code: string): DiscountVoucher | null {
    return (
      this.data.vouchers.find((v) => v.code.toUpperCase() === code.trim().toUpperCase()) || null
    );
  }

  public createVoucher(voucher: DiscountVoucher): DiscountVoucher {
    this.data.vouchers.unshift(voucher);
    this.save();
    return voucher;
  }

  public updateVoucher(id: string, updates: Partial<DiscountVoucher>): DiscountVoucher | null {
    const idx = this.data.vouchers.findIndex((v) => v.id === id);
    if (idx === -1) return null;
    this.data.vouchers[idx] = { ...this.data.vouchers[idx], ...updates };
    this.save();
    return this.data.vouchers[idx];
  }

  public deleteVoucher(id: string): boolean {
    const prevLen = this.data.vouchers.length;
    this.data.vouchers = this.data.vouchers.filter((v) => v.id !== id);
    const deleted = this.data.vouchers.length < prevLen;
    if (deleted) this.save();
    return deleted;
  }

  // --- Reset to default ---
  public reset(): DatabaseSchema {
    this.data = getDefaultData();
    this.save();
    return this.data;
  }
}

export const db = Database.getInstance();
