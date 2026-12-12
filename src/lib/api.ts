import {
  Appointment,
  Transaction,
  DailyCashClosing,
  ServiceItem,
  Professional,
  UserProfile,
  BusinessHour,
  ScheduleBlock,
  SubscriptionDetails,
  UserAccount,
  PlatformSettings,
  DiscountVoucher,
  AuditLog,
  WhatsAppAutomations,
  WhatsAppConnectionStatus,
  WhatsAppConnectResponse,
  WhatsAppPreferences,
  WhatsAppStatusResponse,
  CommissionPayout,
  ProfessionalCommissionSummary,
  PaymentMethod,
} from '../types';
import { StorageService } from './storage';
import {
  DEFAULT_SESSION_EXPIRED_MESSAGE,
  isTokenExpired,
  notifySessionExpired,
  notifyStepUpExpired,
} from './auth';

const API_BASE = '/api';
const TOKEN_KEY = 'agendaflow_jwt_token';
const STEP_UP_TOKEN_KEY = 'agendaflow_super_admin_step_up_token';
const SUPER_ADMIN_VAULT_KEY = 'agendaflow_super_admin_vault_unlocked';
const SUPER_ADMIN_MODAL_KEY = 'agendaflow_super_admin_modal_open';

class SessionExpiredError extends Error {
  public readonly code: string;
  constructor(message = DEFAULT_SESSION_EXPIRED_MESSAGE, code = 'TOKEN_EXPIRED') {
    super(message);
    this.name = 'SessionExpiredError';
    this.code = code;
  }
}

class StepUpExpiredError extends Error {
  public readonly code: string;
  constructor(
    message = 'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
    code = 'STEP_UP_EXPIRED'
  ) {
    super(message);
    this.name = 'StepUpExpiredError';
    this.code = code;
  }
}

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredStepUpToken(): string | null {
  try {
    return sessionStorage.getItem(STEP_UP_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredStepUpToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(STEP_UP_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(STEP_UP_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredStepUpSession(closeModal = false): void {
  try {
    sessionStorage.removeItem(STEP_UP_TOKEN_KEY);
    sessionStorage.removeItem(SUPER_ADMIN_VAULT_KEY);
    if (closeModal) {
      sessionStorage.removeItem(SUPER_ADMIN_MODAL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function isPublicApiRoute(url: string, method = 'GET'): boolean {
  const normalizedMethod = method.toUpperCase();
  const path = url.split('?')[0];

  if (
    path === `${API_BASE}/health` ||
    path === `${API_BASE}/auth/login` ||
    path === `${API_BASE}/auth/register` ||
    path === `${API_BASE}/auth/forgot-password` ||
    path === `${API_BASE}/auth/reset-password`
  ) {
    return true;
  }

  if (normalizedMethod === 'GET') {
    if (
      path === `${API_BASE}/salons` ||
      path.startsWith(`${API_BASE}/salons/`) ||
      path === `${API_BASE}/professionals` ||
      path.startsWith(`${API_BASE}/professionals/`) ||
      path === `${API_BASE}/services` ||
      path.startsWith(`${API_BASE}/services/`) ||
      path === `${API_BASE}/business-hours` ||
      path === `${API_BASE}/schedule-blocks` ||
      path === `${API_BASE}/subscription` ||
      path === `${API_BASE}/platform/settings` ||
      path === `${API_BASE}/appointments`
    ) {
      return true;
    }
  }

  if (normalizedMethod === 'POST') {
    if (
      path === `${API_BASE}/platform/vouchers/validate` ||
      (path === `${API_BASE}/appointments` && !getStoredAuthToken())
    ) {
      return true;
    }
  }

  return false;
}

function handleUnauthorizedPayload(errBody: any): 'SESSION_EXPIRED' | 'STEP_UP_EXPIRED' | 'OTHER' {
  const code = typeof errBody?.code === 'string' ? errBody.code : undefined;

  if (code === 'STEP_UP_EXPIRED' || code === 'STEP_UP_INVALID' || code === 'STEP_UP_REQUIRED') {
    clearStoredStepUpSession(false);
    notifyStepUpExpired({
      code,
      reason:
        errBody?.error ||
        errBody?.message ||
        'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
    });
    return 'STEP_UP_EXPIRED';
  }

  if (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID') {
    notifySessionExpired({
      code,
      reason: DEFAULT_SESSION_EXPIRED_MESSAGE,
    });
    return 'SESSION_EXPIRED';
  }

  return 'OTHER';
}

function ensureValidTokenBeforeRequest(
  url: string,
  method = 'GET',
  isPublicOverride?: boolean
): { token: string | null; isPublic: boolean; expired: boolean } {
  const isPublic = isPublicOverride ?? isPublicApiRoute(url, method);
  const token = getStoredAuthToken();

  if (!isPublic && token && isTokenExpired(token)) {
    notifySessionExpired({
      code: 'TOKEN_EXPIRED',
      reason: DEFAULT_SESSION_EXPIRED_MESSAGE,
    });
    return { token, isPublic, expired: true };
  }

  return { token, isPublic, expired: false };
}

async function safeApiCall<T>(
  url: string,
  options?: RequestInit,
  fallback?: () => T,
  config?: { isPublic?: boolean }
): Promise<T> {
  const method = options?.method || 'GET';
  const { token, isPublic, expired } = ensureValidTokenBeforeRequest(url, method, config?.isPublic);
  if (expired) {
    return fallback ? fallback() : (null as unknown as T);
  }

  try {
    const shouldAttachAuth = Boolean(token && (!isPublic || !isTokenExpired(token)));
    const authHeaders: Record<string, string> = shouldAttachAuth
      ? { Authorization: `Bearer ${token}` }
      : {};

    const stepUpToken =
      !isPublic && url.startsWith(`${API_BASE}/platform/`) ? getStoredStepUpToken() : null;
    if (stepUpToken) {
      authHeaders['X-Step-Up-Token'] = stepUpToken;
    }

    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...options?.headers,
      },
      ...options,
    });
    if (res.ok) {
      return (await res.json()) as T;
    }

    if (res.status === 429) {
      if (fallback) {
        return fallback();
      }
      const errBody = await res.json().catch(() => ({}));
      throw new Error(
        errBody.message ||
          'Muitas tentativas seguidas (429). Por favor, aguarde alguns minutos antes de tentar novamente.'
      );
    }

    if (res.status === 401) {
      const errBody = await res.json().catch(() => ({}));
      const kind = handleUnauthorizedPayload(errBody);
      if (kind === 'STEP_UP_EXPIRED') {
        throw new StepUpExpiredError(
          errBody.error ||
            errBody.message ||
            'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
          errBody.code
        );
      }
      if (kind === 'SESSION_EXPIRED') {
        return fallback ? fallback() : (null as unknown as T);
      }
      if (fallback) {
        return fallback();
      }
      throw new Error(
        errBody.message || errBody.error || 'Autenticação necessária para executar esta operação.'
      );
    }

    if (res.status === 403) {
      if (fallback) {
        return fallback();
      }
      const errBody = await res.json().catch(() => ({}));
      throw new Error(
        errBody.message ||
          errBody.error ||
          'Acesso negado (403): você não possui permissão para executar esta operação.'
      );
    }
  } catch (err: any) {
    if (err instanceof StepUpExpiredError || err instanceof SessionExpiredError) {
      throw err;
    }
    if (
      !fallback &&
      err?.message &&
      (err.message.includes('(429)') || err.message.includes('(403)') || err.message.includes('aguarde'))
    ) {
      throw err;
    }
    console.warn(`[API] Failed to call ${url}, falling back to local storage:`, err);
  }
  return fallback ? fallback() : (null as unknown as T);
}

export const ApiService = {
  // Check backend status
  async checkHealth(): Promise<{ status: string; time: string; architecture: string }> {
    return safeApiCall(`${API_BASE}/health`, undefined, () => ({
      status: 'offline',
      time: new Date().toISOString(),
      architecture: 'monolith-fullstack',
    }));
  },

  // Appointments
  async getAppointments(): Promise<Appointment[]> {
    return safeApiCall(
      `${API_BASE}/appointments`,
      undefined,
      () => StorageService.getAppointments()
    );
  },

  async createAppointment(
    appointment: Appointment,
    options?: { isPublic?: boolean }
  ): Promise<Appointment> {
    // Optimistically save locally
    StorageService.saveAppointments([appointment, ...StorageService.getAppointments()]);

    const res = await safeApiCall<Appointment>(
      `${API_BASE}/appointments`,
      {
        method: 'POST',
        body: JSON.stringify(appointment),
      },
      () => appointment,
      { isPublic: options?.isPublic }
    );
    return res;
  },

  async updateAppointment(id: string, updates: Partial<Appointment>): Promise<Appointment | null> {
    // Update locally
    const current = StorageService.getAppointments();
    const updated = current.map((a) => (a.id === id ? { ...a, ...updates } : a));
    StorageService.saveAppointments(updated);

    return safeApiCall<Appointment | null>(
      `${API_BASE}/appointments/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      () => updated.find((a) => a.id === id) || null
    );
  },

  async deleteAppointment(id: string): Promise<boolean> {
    const current = StorageService.getAppointments();
    StorageService.saveAppointments(current.filter((a) => a.id !== id));

    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/appointments/${id}`,
      { method: 'DELETE' },
      () => ({ success: true })
    ).then((r) => r.success);
  },

  // LGPD Art. 18: Anonymization & Right to be Forgotten
  async anonymizeClientData(phone: string): Promise<{ success: boolean; modifiedCount: number; message: string }> {
    return safeApiCall(
      `${API_BASE}/anonymize-client`,
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
      () => {
        // Fallback local storage anonymization
        const appointments = StorageService.getAppointments();
        const clean = phone.replace(/\D/g, '');
        let count = 0;
        const updated = appointments.map((a) => {
          const aClean = a.clientPhone.replace(/\D/g, '');
          if (aClean.includes(clean) || clean.includes(aClean)) {
            count++;
            return {
              ...a,
              clientName: 'Cliente Anonimizado (LGPD)',
              clientPhone: '(00) 00000-0000',
              clientEmail: undefined,
              notes: 'Dados sensíveis e observações removidas conforme solicitação do titular (LGPD Art. 18).',
              isAnonymized: true,
            };
          }
          return a;
        });
        StorageService.saveAppointments(updated);
        return {
          success: true,
          modifiedCount: count,
          message: `${count} agendamento(s) anonimizado(s) com sucesso.`,
        };
      }
    );
  },

  // Transactions (Fluxo de Caixa)
  async getTransactions(): Promise<Transaction[]> {
    return safeApiCall(
      `${API_BASE}/transactions`,
      undefined,
      () => StorageService.getTransactions()
    );
  },

  async createTransaction(tx: Transaction): Promise<Transaction> {
    const normalized: Transaction = {
      ...tx,
      status: tx.status || 'ATIVO',
    };
    StorageService.saveTransactions([normalized, ...StorageService.getTransactions()]);
    return safeApiCall<Transaction>(
      `${API_BASE}/finance/transactions`,
      {
        method: 'POST',
        body: JSON.stringify(normalized),
      },
      () => normalized
    );
  },

  async reverseTransaction(
    id: string,
    reason: string,
    reversedBy?: string
  ): Promise<{
    success: boolean;
    transaction: Transaction;
    revertedAppointment?: Appointment | null;
    message: string;
  }> {
    const cleanReason = reason.trim();
    const reversedAt = new Date().toISOString();
    const actor = reversedBy || StorageService.getCurrentUser()?.name || 'Gestor';

    // Call backend first to respect 409 CashRegisterClosedError if closed on server
    const reverseUrl = `${API_BASE}/finance/transactions/${encodeURIComponent(id)}/reverse`;
    const { token, expired } = ensureValidTokenBeforeRequest(reverseUrl, 'POST', false);
    if (expired) {
      throw new SessionExpiredError();
    }

    try {
      const res = await fetch(reverseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: cleanReason }),
      });

      if (res.status === 401) {
        const errBody = await res.json().catch(() => ({}));
        const kind = handleUnauthorizedPayload(errBody);
        if (kind === 'SESSION_EXPIRED') {
          throw new SessionExpiredError(errBody.error || DEFAULT_SESSION_EXPIRED_MESSAGE, errBody.code);
        }
        throw new Error(errBody.message || errBody.error || 'Sessão inválida para estorno.');
      }

      if (res.status === 409 || res.status === 403 || res.status === 400) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody.message || errBody.error || 'Não foi possível estornar este lançamento.'
        );
      }

      if (res.ok) {
        const data = await res.json();
        // Synchronize local storage
        const current = StorageService.getTransactions();
        const targetTx = current.find((t) => t.id === id);
        const updatedTxs = current.map((t) => {
          if (
            t.id === id ||
            (targetTx?.appointmentId && t.appointmentId === targetTx.appointmentId)
          ) {
            return {
              ...t,
              status: 'ESTORNADO' as const,
              reversedAt: data.transaction?.reversedAt || reversedAt,
              reversedBy: data.transaction?.reversedBy || actor,
              reversalReason: cleanReason,
            };
          }
          return t;
        });
        StorageService.saveTransactions(updatedTxs);

        if (data.revertedAppointment || targetTx?.appointmentId) {
          const appId = data.revertedAppointment?.id || targetTx?.appointmentId;
          const apps = StorageService.getAppointments().map((a) =>
            a.id === appId && a.status === 'CONCLUIDO'
              ? {
                  ...a,
                  status: 'CONFIRMADO' as const,
                  completedAt: undefined,
                  transactionId: undefined,
                }
              : a
          );
          StorageService.saveAppointments(apps);
        }

        return data;
      }
    } catch (err: any) {
      if (err instanceof SessionExpiredError) {
        throw err;
      }
      if (
        err?.message &&
        (err.message.includes('FECHADO') ||
          err.message.includes('bloqueada') ||
          err.message.includes('permissão') ||
          err.message.includes('motivo') ||
          err.message.includes('Sessão'))
      ) {
        throw err;
      }
    }

    // Fallback offline-first local reversal
    const current = StorageService.getTransactions();
    const target = current.find((t) => t.id === id);
    if (!target) {
      throw new Error('Lançamento não encontrado para estorno.');
    }

    const closings = StorageService.getDailyClosings();
    if (closings.some((c) => c.date === target.date && c.status === 'FECHADO')) {
      throw new Error(
        `Operação bloqueada: o caixa do dia ${target.date} já está FECHADO. Reabra o caixa caso precise estornar movimentações desta data.`
      );
    }

    const updatedTx: Transaction = {
      ...target,
      status: 'ESTORNADO',
      reversedAt,
      reversedBy: actor,
      reversalReason: cleanReason,
    };

    const updatedTxs = current.map((t) => {
      if (
        t.id === id ||
        (target.appointmentId && t.appointmentId === target.appointmentId)
      ) {
        return {
          ...t,
          status: 'ESTORNADO' as const,
          reversedAt,
          reversedBy: actor,
          reversalReason: cleanReason,
        };
      }
      return t;
    });
    StorageService.saveTransactions(updatedTxs);

    let revertedAppointment: Appointment | null = null;
    if (target.appointmentId) {
      const apps = StorageService.getAppointments().map((a) => {
        if (a.id === target.appointmentId && a.status === 'CONCLUIDO') {
          revertedAppointment = {
            ...a,
            status: 'CONFIRMADO',
            completedAt: undefined,
            transactionId: undefined,
          };
          return revertedAppointment;
        }
        return a;
      });
      StorageService.saveAppointments(apps);
    }

    return {
      success: true,
      transaction: updatedTx,
      revertedAppointment,
      message: revertedAppointment
        ? 'Lançamento estornado com sucesso. O agendamento vinculado retornou para Confirmado.'
        : 'Lançamento estornado com sucesso.',
    };
  },

  async deleteTransaction(id: string): Promise<boolean> {
    const res = await this.reverseTransaction(id, 'Estorno solicitado pelo gestor');
    return Boolean(res.success);
  },

  // Daily Closings (Fechamento do Caixa)
  async getDailyClosings(): Promise<DailyCashClosing[]> {
    return safeApiCall(
      `${API_BASE}/daily-closings`,
      undefined,
      () => StorageService.getDailyClosings()
    );
  },

  async saveDailyClosing(closing: DailyCashClosing): Promise<DailyCashClosing> {
    StorageService.saveDailyClosing(closing);
    return safeApiCall<DailyCashClosing>(
      `${API_BASE}/daily-closings`,
      {
        method: 'POST',
        body: JSON.stringify(closing),
      },
      () => closing
    );
  },

  async deleteDailyClosing(id: string): Promise<boolean> {
    StorageService.deleteDailyClosing(id);
    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/daily-closings/${id}`,
      { method: 'DELETE' },
      () => ({ success: true })
    ).then((r) => r.success);
  },

  // Salons
  async getSalons(): Promise<UserProfile[]> {
    return safeApiCall(
      `${API_BASE}/salons`,
      undefined,
      () => StorageService.getSalons()
    );
  },

  async saveSalon(salon: UserProfile): Promise<UserProfile> {
    StorageService.saveProfile(salon);
    return safeApiCall<UserProfile>(
      `${API_BASE}/salons`,
      {
        method: 'POST',
        body: JSON.stringify(salon),
      },
      () => salon
    );
  },

  // Professionals
  async getProfessionals(): Promise<Professional[]> {
    return safeApiCall(
      `${API_BASE}/professionals`,
      undefined,
      () => StorageService.getProfessionals()
    );
  },

  async saveProfessional(prof: Professional): Promise<Professional> {
    return safeApiCall<Professional>(
      `${API_BASE}/professionals`,
      {
        method: 'POST',
        body: JSON.stringify(prof),
      },
      () => prof
    );
  },

  async deleteProfessional(id: string): Promise<boolean> {
    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/professionals/${id}`,
      { method: 'DELETE' },
      () => ({ success: true })
    ).then((r) => Boolean(r?.success));
  },

  async updateProfessionalCommissionRules(
    id: string,
    rules: { serviceCommissionRate: number; productCommissionRate: number }
  ): Promise<Professional | null> {
    return safeApiCall<Professional | null>(
      `${API_BASE}/professionals/${id}/commission-rules`,
      {
        method: 'PUT',
        body: JSON.stringify(rules),
      },
      () => null
    );
  },

  // Commissions & Payouts (v2.0)
  async getCommissionsSummary(filters?: {
    salonId?: string;
    professionalId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{
    totals: {
      grossGenerated: number;
      totalPending: number;
      totalPaid: number;
      recordsCount: number;
    };
    professionals: ProfessionalCommissionSummary[];
    payouts: CommissionPayout[];
  }> {
    const params = new URLSearchParams();
    if (filters?.salonId) params.set('salonId', filters.salonId);
    if (filters?.professionalId && filters.professionalId !== 'ALL') {
      params.set('professionalId', filters.professionalId);
    }
    if (filters?.startDate) params.set('startDate', filters.startDate);
    if (filters?.endDate) params.set('endDate', filters.endDate);
    const query = params.toString() ? `?${params.toString()}` : '';

    return safeApiCall(
      `${API_BASE}/commissions/summary${query}`,
      undefined,
      () => ({
        totals: { grossGenerated: 0, totalPending: 0, totalPaid: 0, recordsCount: 0 },
        professionals: [],
        payouts: [],
      })
    );
  },

  async createCommissionPayout(payload: {
    salonId?: string;
    professionalId: string;
    paymentMethod: PaymentMethod;
    periodStart: string;
    periodEnd: string;
    recordIds?: string[];
    notes?: string;
  }): Promise<{
    payout: CommissionPayout;
    expenseTransaction: Transaction;
    settledCount: number;
  }> {
    const payoutUrl = `${API_BASE}/commissions/payouts`;
    const { token, expired } = ensureValidTokenBeforeRequest(payoutUrl, 'POST', false);
    if (expired) {
      throw new SessionExpiredError();
    }

    const res = await fetch(payoutUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) {
      const err = await res.json().catch(() => ({}));
      const kind = handleUnauthorizedPayload(err);
      if (kind === 'SESSION_EXPIRED') {
        throw new SessionExpiredError(err.error || DEFAULT_SESSION_EXPIRED_MESSAGE, err.code);
      }
      throw new Error(err.error || err.message || 'Autenticação necessária para liquidar comissão.');
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Erro ao liquidar repasse de comissão.');
    }
    return await res.json();
  },

  // Services
  async getServices(): Promise<ServiceItem[]> {
    return safeApiCall(
      `${API_BASE}/services`,
      undefined,
      () => StorageService.getServices()
    );
  },

  async saveService(service: ServiceItem): Promise<ServiceItem> {
    return safeApiCall<ServiceItem>(
      `${API_BASE}/services`,
      {
        method: 'POST',
        body: JSON.stringify(service),
      },
      () => service
    );
  },

  async deleteService(id: string): Promise<boolean> {
    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/services/${id}`,
      { method: 'DELETE' },
      () => ({ success: true })
    ).then((r) => Boolean(r?.success));
  },

  // Business Hours
  async getBusinessHours(): Promise<BusinessHour[]> {
    return safeApiCall(
      `${API_BASE}/business-hours`,
      undefined,
      () => StorageService.getBusinessHours()
    );
  },

  async saveBusinessHours(hours: BusinessHour[]): Promise<BusinessHour[]> {
    return safeApiCall<BusinessHour[]>(
      `${API_BASE}/business-hours`,
      {
        method: 'PUT',
        body: JSON.stringify(hours),
      },
      () => hours
    );
  },

  // Schedule Blocks
  async getScheduleBlocks(): Promise<ScheduleBlock[]> {
    return safeApiCall(
      `${API_BASE}/schedule-blocks`,
      undefined,
      () => StorageService.getScheduleBlocks()
    );
  },

  async saveScheduleBlock(block: ScheduleBlock): Promise<ScheduleBlock> {
    return safeApiCall<ScheduleBlock>(
      `${API_BASE}/schedule-blocks`,
      {
        method: 'POST',
        body: JSON.stringify(block),
      },
      () => block
    );
  },

  async deleteScheduleBlock(id: string): Promise<boolean> {
    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/schedule-blocks/${id}`,
      { method: 'DELETE' },
      () => ({ success: true })
    ).then((r) => Boolean(r?.success));
  },

  async resetDatabase(): Promise<boolean> {
    return safeApiCall<{ success: boolean }>(
      `${API_BASE}/reset`,
      { method: 'POST' },
      () => ({ success: true })
    ).then((r) => Boolean(r?.success));
  },

  // Subscription
  async getSubscription(): Promise<SubscriptionDetails> {
    return safeApiCall(
      `${API_BASE}/subscription`,
      undefined,
      () => StorageService.getSubscription()
    );
  },

  async saveSubscription(sub: SubscriptionDetails): Promise<SubscriptionDetails> {
    return safeApiCall<SubscriptionDetails>(
      `${API_BASE}/subscription`,
      {
        method: 'PUT',
        body: JSON.stringify(sub),
      },
      () => sub
    );
  },

  // Authentication & RBAC
  async login(
    email: string,
    password: string
  ): Promise<{ user: Omit<UserAccount, 'password'>; token: string } | null> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const data = await res.json();
        setStoredAuthToken(data.token);
        return data;
      }
      const err = await res.json().catch(() => ({}));
      if (res.status === 429) {
        throw new Error(
          err.message ||
            'Muitas tentativas de login seguidas. Por segurança, aguarde 15 minutos antes de tentar novamente.'
        );
      }
      throw new Error(err.error || 'Falha ao autenticar.');
    } catch (e) {
      console.warn('[Auth API] Login error:', e);
      throw e;
    }
  },

  async register(
    userData: Partial<UserAccount> & { password: string }
  ): Promise<{ user: Omit<UserAccount, 'password'>; token: string } | null> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      if (res.ok) {
        const data = await res.json();
        setStoredAuthToken(data.token);
        return data;
      }
      const err = await res.json();
      throw new Error(err.error || 'Falha no cadastro.');
    } catch (e) {
      console.warn('[Auth API] Register error:', e);
      throw e;
    }
  },

  async getCurrentUser(): Promise<Omit<UserAccount, 'password'> | null> {
    return safeApiCall<Omit<UserAccount, 'password'> | null>(
      `${API_BASE}/auth/me`,
      undefined,
      () => null
    );
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        message:
          data?.message ||
          'Se o e-mail estiver cadastrado, enviaremos um código de verificação.',
      };
    }

    const err = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        err.message ||
          'Muitas solicitações de recuperação de senha. Aguarde 15 minutos antes de tentar novamente.'
      );
    }

    throw new Error(
      err.message ||
        err.error ||
        'Não foi possível processar a solicitação de recuperação de senha. Tente novamente.'
    );
  },

  async resetPassword(
    email: string,
    code: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, newPassword }),
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({
        success: true,
        message: 'Sua senha foi redefinida com sucesso!',
      }));
      // Sincroniza o cache local apenas após validação confirmada pelo servidor
      StorageService.updateAccountPassword(email, newPassword);
      return data;
    }

    const err = await res.json().catch(() => ({}));
    const validationDetail = Array.isArray(err?.details) ? err.details[0]?.message : undefined;
    throw new Error(
      validationDetail ||
        err.message ||
        err.error ||
        'Código de verificação inválido ou expirado.'
    );
  },

  async verifySuperAdminPassword(
    email: string,
    password: string
  ): Promise<{ verified: boolean; stepUpToken?: string }> {
    const cleanEmail = email.toLowerCase().trim();
    const currentUser = StorageService.getCurrentUser();
    const creatorEmail = (
      StorageService.getPlatformSettings()?.creatorEmail || 'admin@exemplo.com'
    )
      .toLowerCase()
      .trim();
    if (currentUser?.role !== 'SUPER_ADMIN' && cleanEmail !== creatorEmail) {
      throw new Error('Acesso restrito exclusivamente ao Criador da Plataforma.');
    }

    const markSessionUnlocked = (stepUpToken?: string) => {
      try {
        sessionStorage.setItem(SUPER_ADMIN_VAULT_KEY, 'true');
        sessionStorage.setItem(SUPER_ADMIN_MODAL_KEY, 'true');
        if (stepUpToken) {
          setStoredStepUpToken(stepUpToken);
        }
      } catch {
        // ignore storage errors
      }
    };

    const clearSessionUnlocked = () => {
      clearStoredStepUpSession(false);
    };

    const verifyUrl = `${API_BASE}/auth/verify-super-admin`;
    const { token, expired } = ensureValidTokenBeforeRequest(verifyUrl, 'POST', false);
    if (expired) {
      clearSessionUnlocked();
      throw new SessionExpiredError();
    }

    try {
      if (token) {
        // Pre-persist before response finishes so any dev-server file-watcher reload keeps the modal open & unlocked
        markSessionUnlocked();
        const res = await fetch(verifyUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ password }),
        });
        if (res.ok) {
          const data = await res.json();
          markSessionUnlocked(data?.stepUpToken);
          return data;
        }
        clearSessionUnlocked();
        const err = await res.json().catch(() => ({}));
        if (res.status === 401) {
          const kind = handleUnauthorizedPayload(err);
          if (kind === 'SESSION_EXPIRED') {
            throw new SessionExpiredError(err.error || DEFAULT_SESSION_EXPIRED_MESSAGE, err.code);
          }
          if (kind === 'STEP_UP_EXPIRED') {
            throw new StepUpExpiredError(err.error, err.code);
          }
        }
        throw new Error(err.error || 'Senha Master incorreta.');
      }
    } catch (err: any) {
      if (err instanceof SessionExpiredError || err instanceof StepUpExpiredError) {
        clearSessionUnlocked();
        throw err;
      }
      if (err?.message && !err.message.includes('Failed to fetch')) {
        // Check local account if backend wasn't logged in with token yet
        const localUser = StorageService.findAccountByEmail(cleanEmail);
        if (localUser && localUser.role === 'SUPER_ADMIN' && localUser.password === password.trim()) {
          markSessionUnlocked();
          return { verified: true };
        }
        clearSessionUnlocked();
        throw err;
      }
    }

    const localUser = StorageService.findAccountByEmail(cleanEmail);
    if (localUser && localUser.role === 'SUPER_ADMIN' && localUser.password === password.trim()) {
      markSessionUnlocked();
      return { verified: true };
    }
    clearSessionUnlocked();
    throw new Error('Senha Master incorreta. Acesso ao cofre bloqueado.');
  },

  async changePassword(
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    const changeUrl = `${API_BASE}/auth/change-password`;
    const { token, expired } = ensureValidTokenBeforeRequest(changeUrl, 'PUT', false);
    if (expired) {
      throw new SessionExpiredError();
    }

    try {
      if (token) {
        const res = await fetch(changeUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        if (res.ok) {
          StorageService.updateAccountPassword(email, newPassword);
          return await res.json();
        }
        const err = await res.json().catch(() => ({}));
        if (res.status === 401) {
          const kind = handleUnauthorizedPayload(err);
          if (kind === 'SESSION_EXPIRED') {
            throw new SessionExpiredError(err.error || DEFAULT_SESSION_EXPIRED_MESSAGE, err.code);
          }
        }
        if (res.status === 400 && err.error) {
          throw new Error(err.error);
        }
      }
    } catch (err: any) {
      if (err instanceof SessionExpiredError || err?.message === 'Senha atual incorreta.') {
        throw err;
      }
    }

    const localUser = StorageService.findAccountByEmail(email);
    if (!localUser || localUser.password !== currentPassword.trim()) {
      throw new Error('Senha atual incorreta.');
    }
    StorageService.updateAccountPassword(email, newPassword);
    return {
      success: true,
      message: 'Senha alterada com sucesso e sincronizada.',
    };
  },

  logout(): void {
    setStoredAuthToken(null);
    clearStoredStepUpSession(true);
  },

  // Audit Trail (Trilha de Auditoria Imutável)
  async getAuditLogs(salonId?: string): Promise<AuditLog[]> {
    const query = salonId ? `?salonId=${encodeURIComponent(salonId)}` : '';
    return safeApiCall<AuditLog[]>(`${API_BASE}/audit${query}`, undefined, () => []);
  },

  // WhatsApp Automation (Evolution API v2 - Multi-Tenant Self-Service)
  async connectWhatsApp(salonId?: string): Promise<WhatsAppConnectResponse> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    return safeApiCall<WhatsAppConnectResponse>(
      `${API_BASE}/notifications/whatsapp/connect`,
      {
        method: 'POST',
        body: JSON.stringify({ salonId: effectiveSalonId }),
      },
      () => ({
        status: 'ERROR',
        qrCodeBase64: null,
        pairingCode: null,
        instanceName: `agendaflow-${effectiveSalonId}`,
        message: 'Servidor de WhatsApp indisponível no momento. O fallback via wa.me continua ativo.',
      })
    );
  },

  async getWhatsAppStatus(salonId?: string, connect = false): Promise<WhatsAppStatusResponse> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    const params = new URLSearchParams();
    if (effectiveSalonId) params.set('salonId', effectiveSalonId);
    if (connect) params.set('connect', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';

    return safeApiCall<WhatsAppStatusResponse>(
      `${API_BASE}/notifications/whatsapp/status${query}`,
      undefined,
      () => {
        const salon =
          StorageService.getAllSalons().find((s) => s.id === effectiveSalonId) ||
          StorageService.getCurrentSalon();
        const status = salon?.whatsappStatus || 'DISCONNECTED';
        return {
          status,
          phone: salon?.whatsappPhone || null,
          lastConnectedAt: salon?.whatsappLastConnectedAt || null,
          instanceName: salon?.whatsappInstanceName || `agendaflow-${effectiveSalonId}`,
          preferences: {
            whatsappAutoConfirm: salon?.whatsappAutoConfirm ?? true,
            whatsappReminderEnabled: salon?.whatsappReminderEnabled ?? true,
            whatsappReminderHours:
              salon?.whatsappReminderHours === 1 ||
              salon?.whatsappReminderHours === 2 ||
              salon?.whatsappReminderHours === 4 ||
              salon?.whatsappReminderHours === 24
                ? salon.whatsappReminderHours
                : 2,
          },
          connected: status === 'OPEN',
          state: status === 'OPEN' ? 'open' : status === 'CONNECTING' ? 'connecting' : 'offline',
          message: 'Evolution API offline — fallback automático via link wa.me ativo.',
        };
      }
    );
  },

  async sendWhatsAppTest(
    phone: string,
    salonId?: string
  ): Promise<{
    sent: boolean;
    phone: string;
    instanceName: string;
    messageId?: string;
    fallbackWaMeUrl: string;
    error?: string;
  }> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/test`,
      {
        method: 'POST',
        body: JSON.stringify({ salonId: effectiveSalonId, phone }),
      },
      () => {
        const cleanDigits = phone.replace(/\D/g, '');
        const ddiPhone = cleanDigits.startsWith('55') ? cleanDigits : `55${cleanDigits}`;
        return {
          sent: false,
          phone: ddiPhone,
          instanceName: `agendaflow-${effectiveSalonId}`,
          fallbackWaMeUrl: `https://wa.me/${ddiPhone}`,
          error: 'Instância WhatsApp desconectada ou servidor offline.',
        };
      }
    );
  },

  async updateWhatsAppPreferences(
    preferences: Partial<WhatsAppPreferences> & {
      automations?: Partial<WhatsAppAutomations>;
    },
    salonId?: string
  ): Promise<{
    preferences: WhatsAppPreferences;
    automations?: WhatsAppAutomations;
    message: string;
  }> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/preferences`,
      {
        method: 'PATCH',
        body: JSON.stringify({ salonId: effectiveSalonId, ...preferences }),
      },
      () => {
        const salon =
          StorageService.getAllSalons().find((s) => s.id === effectiveSalonId) ||
          StorageService.getCurrentSalon();
        const merged: WhatsAppPreferences = {
          whatsappAutoConfirm:
            preferences.whatsappAutoConfirm ?? salon?.whatsappAutoConfirm ?? true,
          whatsappReminderEnabled:
            preferences.whatsappReminderEnabled ?? salon?.whatsappReminderEnabled ?? true,
          whatsappReminderHours: (preferences.whatsappReminderHours ??
            salon?.whatsappReminderHours ??
            2) as 1 | 2 | 4 | 24,
        };
        const mergedAutomations = preferences.automations
          ? ({
              ...(salon?.whatsappAutomations || {}),
              ...preferences.automations,
            } as WhatsAppAutomations)
          : salon?.whatsappAutomations;

        if (salon) {
          StorageService.saveProfile({
            ...salon,
            ...merged,
            ...(mergedAutomations ? { whatsappAutomations: mergedAutomations } : {}),
          });
        }
        return {
          preferences: merged,
          automations: mergedAutomations,
          message: 'Preferências salvas localmente.',
        };
      }
    );
  },

  async getWhatsAppAutomations(salonId?: string): Promise<{
    automations: WhatsAppAutomations;
    defaults: WhatsAppAutomations;
    preferences: WhatsAppPreferences;
  }> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    const params = new URLSearchParams({ salonId: effectiveSalonId });
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/automations?${params.toString()}`,
      undefined,
      () => {
        const salon =
          StorageService.getAllSalons().find((s) => s.id === effectiveSalonId) ||
          StorageService.getCurrentSalon();
        const defaults: WhatsAppAutomations = {
          bookingReceived: {
            enabled: true,
            template:
              'Olá, *{{cliente}}*! 👋\n\nRecebemos sua solicitação de agendamento no *{{salao}}*:\n✨ Serviço: *{{servico}}*\n👤 Profissional: *{{profissional}}*\n📅 Data: *{{data}}* às *{{hora}}*\n💰 Valor: *{{valor}}*\n\nAssim que a equipe confirmar seu horário na agenda, você receberá um aviso por aqui!',
          },
          bookingConfirmed: {
            enabled: salon?.whatsappAutoConfirm ?? true,
            template:
              'Olá, *{{cliente}}*! ✨\n\nSeu agendamento para *{{servico}}* com *{{profissional}}* no *{{salao}}* foi *CONFIRMADO*!\n📅 Data: *{{data}}* às *{{hora}}*\n💰 Valor: *{{valor}}*\n\nCaso precise reagendar ou cancelar, responda *2* nesta conversa.',
          },
          bookingCanceled: {
            enabled: salon?.whatsappAutoConfirm ?? true,
            template:
              'Olá, *{{cliente}}*.\n\nInformamos que seu agendamento de *{{servico}}* para *{{data}}* às *{{hora}}* no *{{salao}}* foi cancelado.\n\nEntre em contato conosco caso deseje escolher um novo horário.',
          },
          appointmentReminder: {
            enabled: salon?.whatsappReminderEnabled ?? true,
            template:
              'Olá, *{{cliente}}*! ⏰\n\nLembrete do seu atendimento de *{{servico}}* com *{{profissional}}* em *{{data}}* às *{{hora}}* no *{{salao}}*.\n\nResponda:\n*1* — Para CONFIRMAR sua presença\n*2* — Caso precise CANCELAR',
          },
          postServiceThanks: {
            enabled: false,
            template:
              'Olá, *{{cliente}}*! 💖\n\nMuito obrigado pela sua visita hoje no *{{salao}}* para realizar *{{servico}}* com *{{profissional}}*!\n\nEsperamos que tenha amado o resultado. Até a próxima! ✨',
          },
        };
        const automations = salon?.whatsappAutomations
          ? { ...defaults, ...salon.whatsappAutomations }
          : defaults;
        return {
          automations,
          defaults,
          preferences: {
            whatsappAutoConfirm: salon?.whatsappAutoConfirm ?? true,
            whatsappReminderEnabled: salon?.whatsappReminderEnabled ?? true,
            whatsappReminderHours:
              salon?.whatsappReminderHours === 1 ||
              salon?.whatsappReminderHours === 2 ||
              salon?.whatsappReminderHours === 4 ||
              salon?.whatsappReminderHours === 24
                ? salon.whatsappReminderHours
                : 2,
          },
        };
      }
    );
  },

  async updateWhatsAppAutomations(
    payload: {
      automations: Partial<WhatsAppAutomations>;
      whatsappReminderHours?: 1 | 2 | 4 | 24;
    },
    salonId?: string
  ): Promise<{
    preferences: WhatsAppPreferences;
    automations?: WhatsAppAutomations;
    message: string;
  }> {
    return this.updateWhatsAppPreferences(
      {
        automations: payload.automations,
        ...(payload.whatsappReminderHours
          ? { whatsappReminderHours: payload.whatsappReminderHours }
          : {}),
      },
      salonId
    );
  },

  async disconnectWhatsApp(
    salonId?: string
  ): Promise<{ status: 'DISCONNECTED'; instanceName: string; message: string }> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/disconnect`,
      {
        method: 'POST',
        body: JSON.stringify({ salonId: effectiveSalonId }),
      },
      () => ({
        status: 'DISCONNECTED',
        instanceName: `agendaflow-${effectiveSalonId}`,
        message: 'WhatsApp desconectado.',
      })
    );
  },

  async resetWhatsApp(
    salonId?: string
  ): Promise<{ status: 'DISCONNECTED'; instanceName: string; message: string }> {
    const effectiveSalonId = salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/reset`,
      {
        method: 'POST',
        body: JSON.stringify({ salonId: effectiveSalonId }),
      },
      () => ({
        status: 'DISCONNECTED',
        instanceName: `agendaflow-${effectiveSalonId}`,
        message: 'Sessão reiniciada.',
      })
    );
  },

  async sendWhatsAppMessage(payload: {
    salonId?: string;
    appointmentId?: string;
    phone: string;
    message: string;
  }): Promise<{
    sent: boolean;
    instanceName: string;
    fallbackWaMeUrl: string;
    messageId?: string;
    error?: string;
  }> {
    return safeApiCall(
      `${API_BASE}/notifications/whatsapp/send`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      () => {
        const effectiveSalonId =
          payload.salonId || StorageService.getCurrentSalon()?.id || 'salon_principal';
        const cleanDigits = payload.phone.replace(/\D/g, '');
        const ddiPhone = cleanDigits.startsWith('55') ? cleanDigits : `55${cleanDigits}`;
        return {
          sent: false,
          instanceName: `agendaflow-${effectiveSalonId}`,
          fallbackWaMeUrl: `https://wa.me/${ddiPhone}?text=${encodeURIComponent(payload.message)}`,
          error: 'Usando fallback local wa.me',
        };
      }
    );
  },

  // Platform & Super Admin (Creator Exclusive)
  async getPlatformSettings(): Promise<PlatformSettings> {
    return safeApiCall<PlatformSettings>(
      `${API_BASE}/platform/settings`,
      undefined,
      () => StorageService.getPlatformSettings()
    );
  },

  async updatePlatformSettings(settings: Partial<PlatformSettings>): Promise<PlatformSettings> {
    const res = await safeApiCall<any>(
      `${API_BASE}/platform/settings`,
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      },
      () => {
        const curr = StorageService.getPlatformSettings();
        const merged = { ...curr, ...settings };
        StorageService.savePlatformSettings(merged);
        return merged;
      }
    );
    return res?.settings || res;
  },

  async getVouchers(): Promise<DiscountVoucher[]> {
    return safeApiCall<DiscountVoucher[]>(
      `${API_BASE}/platform/vouchers`,
      undefined,
      () => StorageService.getVouchers()
    );
  },

  async createVoucher(voucher: Partial<DiscountVoucher>): Promise<DiscountVoucher> {
    const res = await safeApiCall<any>(
      `${API_BASE}/platform/vouchers`,
      {
        method: 'POST',
        body: JSON.stringify(voucher),
      },
      () => StorageService.createVoucher(voucher as any)
    );
    return res?.voucher || res;
  },

  async updateVoucher(id: string, updates: Partial<DiscountVoucher>): Promise<DiscountVoucher> {
    const res = await safeApiCall<any>(
      `${API_BASE}/platform/vouchers/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      () => {
        const vouchers = StorageService.getVouchers();
        const idx = vouchers.findIndex((v) => v.id === id);
        if (idx !== -1) {
          vouchers[idx] = { ...vouchers[idx], ...updates };
          StorageService.saveVouchers(vouchers);
          return vouchers[idx];
        }
        throw new Error('Voucher not found');
      }
    );
    return res?.voucher || res;
  },

  async deleteVoucher(id: string): Promise<boolean> {
    return safeApiCall<boolean>(
      `${API_BASE}/platform/vouchers/${id}`,
      { method: 'DELETE' },
      () => {
        StorageService.deleteVoucher(id);
        return true;
      }
    );
  },

  async validateVoucher(
    code: string,
    currentTotal: number
  ): Promise<{
    valid: boolean;
    discountAmount: number;
    finalTotal: number;
    message: string;
    voucher?: DiscountVoucher;
  }> {
    return safeApiCall(
      `${API_BASE}/platform/vouchers/validate`,
      {
        method: 'POST',
        body: JSON.stringify({ code, currentTotal }),
      },
      () => StorageService.validateAndApplyVoucher(code, currentTotal)
    );
  },

  async getSubscribers(): Promise<any[]> {
    return safeApiCall<any[]>(
      `${API_BASE}/platform/subscribers`,
      undefined,
      () => []
    );
  },

  async extendSubscriberTrial(salonId: string, days: number): Promise<SubscriptionDetails> {
    return safeApiCall<SubscriptionDetails>(
      `${API_BASE}/platform/subscribers/${salonId}/trial`,
      {
        method: 'POST',
        body: JSON.stringify({ days }),
      },
      () => StorageService.extendTrialDays(days)
    );
  },
};
