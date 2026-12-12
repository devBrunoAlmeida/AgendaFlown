import { z } from 'zod';

export const sendWhatsAppMessageSchema = z.object({
  salonId: z.string().optional(),
  appointmentId: z.string().optional(),
  phone: z
    .string()
    .min(8, 'Telefone do destinatário deve ter no mínimo 8 dígitos')
    .max(25, 'Telefone muito longo'),
  message: z
    .string()
    .min(2, 'O texto da mensagem é obrigatório')
    .max(2000, 'Mensagem excede 2000 caracteres'),
});

export const connectWhatsAppSchema = z.object({
  salonId: z.string().optional(),
});

export const testWhatsAppSchema = z.object({
  salonId: z.string().optional(),
  phone: z
    .string()
    .min(8, 'Informe um número de telefone válido com DDD')
    .max(25, 'Telefone muito longo'),
});

export const whatsappTriggerConfigSchema = z.object({
  enabled: z.boolean().optional(),
  template: z.string().min(1).max(2000).optional(),
});

export const whatsappAutomationsSchema = z.object({
  bookingReceived: whatsappTriggerConfigSchema.optional(),
  bookingConfirmed: whatsappTriggerConfigSchema.optional(),
  bookingCanceled: whatsappTriggerConfigSchema.optional(),
  appointmentReminder: whatsappTriggerConfigSchema.optional(),
  postServiceThanks: whatsappTriggerConfigSchema.optional(),
});

export const updateWhatsAppPreferencesSchema = z.object({
  salonId: z.string().optional(),
  whatsappAutoConfirm: z.boolean().optional(),
  whatsappReminderEnabled: z.boolean().optional(),
  whatsappReminderHours: z
    .number()
    .refine((val): val is 1 | 2 | 4 | 24 => [1, 2, 4, 24].includes(val), {
      message: 'A antecedência do lembrete deve ser 1, 2, 4 ou 24 horas.',
    })
    .optional(),
  automations: whatsappAutomationsSchema.optional(),
});

export const disconnectWhatsAppSchema = z.object({
  salonId: z.string().optional(),
});

export const resetWhatsAppSchema = z.object({
  salonId: z.string().optional(),
});

export const whatsappWebhookSchema = z
  .object({
    event: z.string().optional(),
    instance: z.string().optional(),
    salonId: z.string().optional(),
    phone: z.string().optional(),
    text: z.string().optional(),
    data: z
      .object({
        state: z.string().optional(),
        statusReason: z.number().optional(),
        instance: z.string().optional(),
        wuid: z.string().optional(),
        ownerJid: z.string().optional(),
        number: z.string().optional(),
        key: z
          .object({
            remoteJid: z.string().optional(),
            fromMe: z.boolean().optional(),
            id: z.string().optional(),
          })
          .optional(),
        message: z
          .object({
            conversation: z.string().optional(),
            extendedTextMessage: z
              .object({
                text: z.string().optional(),
              })
              .optional(),
          })
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export type SendWhatsAppMessageDTO = z.infer<typeof sendWhatsAppMessageSchema>;
export type ConnectWhatsAppDTO = z.infer<typeof connectWhatsAppSchema>;
export type TestWhatsAppDTO = z.infer<typeof testWhatsAppSchema>;
export type UpdateWhatsAppPreferencesDTO = z.infer<typeof updateWhatsAppPreferencesSchema>;
export type DisconnectWhatsAppDTO = z.infer<typeof disconnectWhatsAppSchema>;
export type ResetWhatsAppDTO = z.infer<typeof resetWhatsAppSchema>;
export type WhatsAppWebhookDTO = z.infer<typeof whatsappWebhookSchema>;
