export type AppointmentStatus = 'PENDENTE' | 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO';

export type PaymentMethod = 'PIX' | 'CREDITO' | 'DEBITO' | 'DINHEIRO';

export type TransactionType = 'ENTRADA' | 'SAIDA';

export type TransactionCategory =
  | 'SERVICO'
  | 'PRODUTO'
  | 'ALUGUEL'
  | 'FORNECEDOR'
  | 'EQUIPAMENTO'
  | 'COMISSAO'
  | 'INSUMOS'
  | 'MARKETING'
  | 'OUTROS';

export interface Professional {
  id: string;
  name: string;
  role: string; // Especialidade ou cargo (ex: Cabeleireira, Barbeiro, Esteticista, Manicure)
  phone?: string;
  email?: string;
  avatarUrl?: string; // Foto de perfil do integrante da equipe
  bio?: string;
  services: string[]; // Lista de IDs de serviços que este profissional atende, ou ['*'] para todos
  isActive: boolean;
  color: string; // Cor de identificação na agenda
  salonId?: string;
  serviceCommissionRate?: number; // Percentual (0-100) sobre serviços (v2.0)
  productCommissionRate?: number; // Percentual (0-100) sobre produtos home care (v2.0)
}

export type WhatsAppInstanceStatus = 'DISCONNECTED' | 'CONNECTING' | 'OPEN' | 'ERROR';

export type WhatsAppReminderHours = 1 | 2 | 4 | 24;

export type WhatsAppAutomationTriggerKey =
  | 'bookingReceived'
  | 'bookingConfirmed'
  | 'bookingCanceled'
  | 'appointmentReminder'
  | 'postServiceThanks';

export interface WhatsAppAutomationTriggerConfig {
  enabled: boolean;
  template: string;
}

export interface WhatsAppAutomations {
  bookingReceived: WhatsAppAutomationTriggerConfig;
  bookingConfirmed: WhatsAppAutomationTriggerConfig;
  bookingCanceled: WhatsAppAutomationTriggerConfig;
  appointmentReminder: WhatsAppAutomationTriggerConfig;
  postServiceThanks: WhatsAppAutomationTriggerConfig;
}

export interface WhatsAppPreferences {
  whatsappAutoConfirm: boolean;
  whatsappReminderEnabled: boolean;
  whatsappReminderHours: WhatsAppReminderHours;
}

export interface WhatsAppStatusResponse {
  status: WhatsAppInstanceStatus;
  phone?: string | null;
  lastConnectedAt?: string | null;
  instanceName: string;
  preferences: WhatsAppPreferences;
  automations?: WhatsAppAutomations;
  connected: boolean;
  state: 'open' | 'connecting' | 'close' | 'offline';
  qrcodeBase64?: string;
  pairingCode?: string;
  message?: string;
}

export interface WhatsAppConnectResponse {
  status: WhatsAppInstanceStatus;
  qrCodeBase64?: string | null;
  pairingCode?: string | null;
  instanceName: string;
  message?: string;
}

export interface UserProfile {
  id: string;
  name: string; // Nome do responsável/proprietário
  businessName: string; // Nome do salão/clínica/barbearia
  businessType?: string; // 'Salão de Beleza' | 'Barbearia' | 'Clínica de Estética' | 'Esmalteria' | 'Spa' | 'Outro'
  slug: string;
  profession: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  avatarUrl?: string; // Foto de perfil / Logotipo do salão
  coverUrl?: string;
  bio: string;
  pixKey?: string;
  primaryColor?: string; // Cor primária personalizada (ex: #10b981)
  secondaryColor?: string; // Cor secundária personalizada (ex: #047857)
  ownerUserId?: string; // ID do usuário assinante proprietário
  evolutionInstanceName?: string; // Instância Evolution API v2 do salão (legado)
  whatsappConnected?: boolean; // Status de conexão da instância WhatsApp (legado)
  whatsappInstanceName?: string;
  whatsappStatus?: WhatsAppInstanceStatus;
  whatsappPhone?: string;
  whatsappAutoConfirm?: boolean;
  whatsappReminderEnabled?: boolean;
  whatsappReminderHours?: number;
  whatsappLastConnectedAt?: string;
  whatsappAutomations?: WhatsAppAutomations;
}

export type Salon = UserProfile;

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE' | 'PROFISSIONAL';
  avatarUrl?: string;
  phone?: string;
  professionalId?: string; // Vincula ao perfil do profissional na agenda
  salonId?: string; // Salão ao qual o usuário pertence
  createdAt: string;
}

export interface DiscountVoucher {
  id: string;
  code: string; // Ex: PROMO50, BEMVINDO30, TESTEGRATIS
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number; // Ex: 20 (%) ou 30.00 (R$)
  maxUses?: number;
  usedCount: number;
  validUntil?: string; // YYYY-MM-DD
  isActive: boolean;
  createdAt: string;
}

export interface SubscriptionPlanPricing {
  basePrice: number; // Ex: 49.90 (inclui 1 salão e 1 profissional)
  includedSalons: number; // 1
  includedProfessionals: number; // 1
  extraSalonPrice: number; // Ex: 39.90 por salão adicional
  extraProfessionalPrice: number; // Ex: 19.90 por integrante adicional
}

export interface PlatformSettings {
  saasName: string;
  creatorEmail: string;
  trialPeriodDays: number; // Ex: 14 dias
  trialEnabled: boolean; // Novos cadastros iniciam com teste gratuito
  billingCycleDays: number; // Periodicidade de cobrança (ex: 30 dias)
  pricing: SubscriptionPlanPricing;
  vouchers: DiscountVoucher[];
}

export interface BillingInvoice {
  id: string;
  date: string;
  description: string;
  amount: number;
  status: 'PAGO' | 'PENDENTE';
  paymentMethod: string;
  salonsCount: number;
  professionalsCount: number;
}

export interface SubscriptionDetails {
  status: 'ATIVA' | 'TESTE_GRATIS' | 'PENDENTE' | 'CANCELADA';
  tierName: string; // Ex: "Plano AgendaFlow Pro Multi-Salão"
  renewsAt: string; // Data da próxima fatura
  trialEndsAt?: string; // Data final do período de teste gratuito
  appliedVoucherCode?: string; // Cupom aplicado
  discountAmount?: number; // Valor de desconto concedido
  pricing: SubscriptionPlanPricing;
  paymentMethod: 'CARTAO' | 'PIX' | 'BOLETO';
  cardLastFour?: string;
  invoices?: BillingInvoice[];
}

export interface BusinessHour {
  id: string;
  dayOfWeek: number; // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
  isOpen: boolean;
  startTime: string; // "09:00"
  endTime: string;   // "18:00"
  hasBreak: boolean;
  breakStart?: string; // "12:00"
  breakEnd?: string;   // "13:00"
}

export interface ScheduleBlock {
  id: string;
  salonId?: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  isAllDay: boolean;
  notes?: string;
  professionalId?: string; // Opcional: se o bloqueio for específico de um membro da equipe (ou geral do salão)
}

export interface ServiceItem {
  id: string;
  salonId?: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  category: string;
  isActive: boolean;
  color?: string;
}

export interface Appointment {
  id: string;
  salonId?: string; // Salão ao qual o agendamento pertence (Multi-tenancy)
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  serviceId: string;
  serviceName: string;
  serviceDuration: number;
  servicePrice: number;
  professionalId?: string; // ID do profissional escolhido (ou atribuído)
  professionalName?: string; // Nome do profissional
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  status: AppointmentStatus;
  notes?: string;
  lgpdConsent?: boolean; // Consentimento com termos da LGPD
  lgpdConsentAt?: string; // Data e hora do consentimento
  isAnonymized?: boolean; // Direito ao Esquecimento / Anonimização (Art. 18 LGPD)
  createdAt: string;
  completedAt?: string;
  paymentMethod?: PaymentMethod;
  finalAmount?: number;
  productAmount?: number;
  tipAmount?: number;
  transactionId?: string;
  reminderSentAt?: string; // Data/hora do envio do lembrete automático 2h antes (v2.0)
  confirmationSentAt?: string; // Data/hora do disparo automático de confirmação/status (v2.0)
  deletedAt?: string; // Soft Delete (Auditoria)
  deletedByUserId?: string;
}

export type TransactionStatus = 'ATIVO' | 'ESTORNADO';

export interface Transaction {
  id: string;
  salonId?: string; // Salão ao qual a movimentação pertence (Multi-tenancy)
  appointmentId?: string;
  professionalId?: string;
  professionalName?: string;
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  date: string; // "YYYY-MM-DD"
  createdAt: string;
  status?: TransactionStatus; // 'ATIVO' (default) | 'ESTORNADO'
  reversedAt?: string; // ISO datetime do estorno
  reversedBy?: string; // ID ou Nome de quem realizou o estorno
  reversalReason?: string; // Motivo obrigatório do estorno contábil
  deletedAt?: string; // Soft Delete legado (Auditoria Financeira)
  deletedByUserId?: string;
}

export type AuditActionType =
  | 'TRANSACTION_CREATE'
  | 'TRANSACTION_REVERSE'
  | 'TRANSACTION_SOFT_DELETE'
  | 'DAILY_CLOSING_SAVE'
  | 'DAILY_CLOSING_REOPEN'
  | 'APPOINTMENT_SOFT_DELETE'
  | 'LGPD_CLIENT_ANONYMIZE'
  | 'SUPER_ADMIN_VAULT_UNLOCK'
  | 'SUPER_ADMIN_VAULT_FAILED'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_LOCKED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'WHATSAPP_WEBHOOK_STATUS_UPDATE'
  | 'WHATSAPP_MESSAGE_SENT'
  | 'WHATSAPP_INSTANCE_CONNECTED'
  | 'WHATSAPP_INSTANCE_DISCONNECTED'
  | 'WHATSAPP_INSTANCE_RESET'
  | 'WHATSAPP_PREFERENCES_UPDATED'
  | 'COMMISSION_RULES_UPDATED'
  | 'COMMISSION_PAYOUT_CREATED';

export type CommissionStatus = 'PENDING' | 'PAID';

export interface CommissionRecord {
  id: string;
  salonId?: string;
  professionalId: string;
  professionalName?: string;
  appointmentId?: string;
  transactionId?: string;
  serviceAmount: number;
  productAmount: number;
  tipAmount: number;
  commissionAmount: number;
  status: CommissionStatus;
  payoutId?: string;
  date: string; // "YYYY-MM-DD"
  description?: string;
  createdAt: string;
}

export interface CommissionPayout {
  id: string;
  salonId?: string;
  professionalId: string;
  professionalName?: string;
  paidByUserId: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  periodStart: string;
  periodEnd: string;
  transactionId?: string;
  notes?: string;
  createdAt: string;
}

export interface ProfessionalCommissionSummary {
  professionalId: string;
  professionalName: string;
  role: string;
  color: string;
  serviceCommissionRate: number;
  productCommissionRate: number;
  grossGenerated: number;
  pendingAmount: number;
  paidAmount: number;
  recordsCount: number;
  pendingRecordsCount: number;
  records: CommissionRecord[];
}

export interface WhatsAppConnectionStatus {
  connected: boolean;
  state: 'open' | 'connecting' | 'close' | 'offline';
  instanceName: string;
  qrcodeBase64?: string;
  pairingCode?: string;
  message?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  salonId?: string;
  action: AuditActionType;
  targetId?: string;
  ip?: string;
  details?: string;
}

export interface FinancialSummary {
  totalInflow: number;
  totalOutflow: number;
  netBalance: number;
  averageTicket: number;
  projectedRevenue: number;
  paymentMethodDistribution: {
    method: PaymentMethod;
    label: string;
    total: number;
    count: number;
    percentage: number;
  }[];
  topServices: {
    serviceName: string;
    count: number;
    totalRevenue: number;
  }[];
  teamPerformance?: {
    professionalId: string;
    professionalName: string;
    count: number;
    totalRevenue: number;
    color: string;
  }[];
}

export interface SavedClientInfo {
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  lastBookedAt: string;
  salonId?: string;
  totalBookings?: number;
}

export interface DailyCashClosing {
  id: string;
  salonId?: string;
  date: string; // "YYYY-MM-DD"
  closedAt: string; // ISO datetime
  closedBy: string; // Nome de quem fechou
  openingBalance: number; // Fundo de troco / Saldo inicial
  totalInflow: number; // Total de entradas do dia
  totalOutflow: number; // Total de saídas do dia
  netBalance: number; // Resultado líquido do dia (Inflow - Outflow)
  appointmentsCount: number; // Quantidade de atendimentos concluídos no dia
  paymentBreakdown: {
    method: PaymentMethod;
    label: string;
    amount: number;
    count: number;
  }[];
  cashExpected: number; // Dinheiro esperado (Abertura + Entradas Dinheiro - Saídas Dinheiro)
  cashCounted: number; // Dinheiro físico conferido na gaveta
  cashDifference: number; // Diferença (Contado - Esperado)
  notes?: string;
  status: 'FECHADO';
}

