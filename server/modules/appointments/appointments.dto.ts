import { z } from 'zod';

export const createAppointmentSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  clientName: z.string().min(2, 'Nome do cliente deve ter no mínimo 2 caracteres').max(100),
  clientPhone: z.string().min(8, 'Telefone do cliente deve ter no mínimo 8 dígitos').max(20),
  clientEmail: z.string().email('E-mail inválido').optional().or(z.literal('')),
  serviceId: z.string().min(1, 'Serviço é obrigatório'),
  serviceName: z.string().min(1, 'Nome do serviço é obrigatório'),
  serviceDuration: z.number().int().min(5).default(45),
  servicePrice: z.number().min(0).default(0),
  professionalId: z.string().optional(),
  professionalName: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário de início deve estar no formato HH:MM'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário de término deve estar no formato HH:MM').optional(),
  status: z.enum(['PENDENTE', 'CONFIRMADO', 'CONCLUIDO', 'CANCELADO']).optional().default('PENDENTE'),
  notes: z.string().max(1000).optional().default(''),
  lgpdConsent: z.boolean().optional(),
  lgpdConsentAt: z.string().optional(),
  isAnonymized: z.boolean().optional(),
  createdAt: z.string().optional(),
});

export const updateAppointmentSchema = z.object({
  salonId: z.string().optional(),
  status: z.enum(['PENDENTE', 'CONFIRMADO', 'CONCLUIDO', 'CANCELADO']).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  paymentMethod: z.enum(['PIX', 'CREDITO', 'DEBITO', 'DINHEIRO']).optional(),
  finalAmount: z.number().min(0).optional(),
  productAmount: z.number().min(0).optional(),
  tipAmount: z.number().min(0).optional(),
  notes: z.string().optional(),
  professionalId: z.string().optional(),
  professionalName: z.string().optional(),
  transactionId: z.string().optional(),
  completedAt: z.string().optional(),
});

export const queryAppointmentsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['PENDENTE', 'CONFIRMADO', 'CONCLUIDO', 'CANCELADO']).optional(),
  professionalId: z.string().optional(),
  salonId: z.string().optional(),
  publicSlotMask: z.string().optional(),
});

export const anonymizeClientSchema = z.object({
  phone: z
    .string()
    .min(8, 'Telefone do cliente deve conter no mínimo 8 dígitos para anonimização LGPD')
    .max(25, 'Formato de telefone inválido')
    .regex(/^[\d\s()+-]+$/, 'O telefone informado contém caracteres inválidos'),
  salonId: z.string().optional(),
});

export type CreateAppointmentDTO = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentDTO = z.infer<typeof updateAppointmentSchema>;
export type QueryAppointmentsDTO = z.infer<typeof queryAppointmentsSchema>;
export type AnonymizeClientDTO = z.infer<typeof anonymizeClientSchema>;
