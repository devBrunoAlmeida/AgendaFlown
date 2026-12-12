import { z } from 'zod';

export const updateSalonSchema = z
  .object({
    id: z.string().optional(),
    ownerUserId: z.string().optional(),
    name: z.string().min(2, 'Nome do proprietário/responsável obrigatório').default('Proprietário'),
    businessName: z.string().min(2, 'Nome do salão/clínica deve ter no mínimo 2 caracteres').max(100),
    businessType: z.string().optional(),
    slug: z.string().optional(),
    profession: z.string().optional().default('Beleza & Estética'),
    phone: z.string().optional().default(''),
    email: z.string().email('E-mail inválido').optional().or(z.literal('')),
    address: z.string().optional().default(''),
    city: z.string().optional().default(''),
    avatarUrl: z.string().optional().or(z.literal('')),
    coverUrl: z.string().optional().or(z.literal('')),
    bio: z.string().max(1000).optional().default(''),
    pixKey: z.string().optional().default(''),
    primaryColor: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
      .optional()
      .default('#10b981'),
    secondaryColor: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
      .optional()
      .default('#0f766e'),
    evolutionInstanceName: z.string().max(100).optional(),
    whatsappConnected: z.boolean().optional(),
    whatsappInstanceName: z.string().max(100).optional(),
    whatsappStatus: z.enum(['DISCONNECTED', 'CONNECTING', 'OPEN', 'ERROR']).optional(),
    whatsappPhone: z.string().max(30).optional().nullable(),
    whatsappAutoConfirm: z.boolean().optional(),
    whatsappReminderEnabled: z.boolean().optional(),
    whatsappReminderHours: z.number().int().optional(),
    whatsappLastConnectedAt: z.string().optional().nullable(),
    whatsappAutomations: z.any().optional(),
  })
  .passthrough();

export const businessHourItemSchema = z.object({
  id: z.string(),
  dayOfWeek: z.number().int().min(0).max(6),
  isOpen: z.boolean(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  hasBreak: z.boolean(),
  breakStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  breakEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
});

export const updateBusinessHoursSchema = z.array(businessHourItemSchema);

export const createScheduleBlockSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  title: z.string().min(2, 'Título do bloqueio é obrigatório').max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('08:00'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('18:00'),
  isAllDay: z.boolean().default(false),
  notes: z.string().max(500).optional(),
  professionalId: z.string().optional(),
});

export const updateSubscriptionSchema = z
  .object({
    status: z.enum(['ATIVA', 'TESTE_GRATIS', 'PENDENTE', 'CANCELADA']).optional(),
    tierName: z.string().optional(),
    renewsAt: z.string().optional(),
    trialEndsAt: z.string().optional(),
    appliedVoucherCode: z.string().optional(),
    discountAmount: z.number().optional(),
    paymentMethod: z.enum(['CARTAO', 'PIX', 'BOLETO']).optional(),
    cardLastFour: z.string().optional(),
  })
  .passthrough();

export type UpdateSalonDTO = z.infer<typeof updateSalonSchema>;
export type BusinessHourItemDTO = z.infer<typeof businessHourItemSchema>;
export type CreateScheduleBlockDTO = z.infer<typeof createScheduleBlockSchema>;
export type UpdateSubscriptionDTO = z.infer<typeof updateSubscriptionSchema>;
