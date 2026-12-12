import { z } from 'zod';

export const updatePlatformSettingsSchema = z.object({
  saasName: z.string().min(2).max(100).optional(),
  creatorEmail: z.string().email().optional(),
  trialPeriodDays: z.number().int().min(0).max(365).optional(),
  trialEnabled: z.boolean().optional(),
  billingCycleDays: z.number().int().min(1).max(365).optional(),
  pricing: z
    .object({
      basePrice: z.number().positive().optional(),
      includedSalons: z.number().int().min(1).optional(),
      includedProfessionals: z.number().int().min(1).optional(),
      extraSalonPrice: z.number().nonnegative().optional(),
      extraProfessionalPrice: z.number().nonnegative().optional(),
    })
    .optional(),
});

export const createVoucherSchema = z.object({
  code: z
    .string()
    .min(3, 'O código deve ter pelo menos 3 caracteres')
    .max(30)
    .transform((val) => val.trim().toUpperCase()),
  description: z.string().max(200).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.number().positive('O valor do desconto deve ser maior que zero'),
  maxUses: z.number().int().positive().optional(),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de validade deve ser YYYY-MM-DD').optional(),
  isActive: z.boolean().default(true),
});

export const updateVoucherSchema = createVoucherSchema.partial();

export const validateVoucherSchema = z.object({
  code: z.string().min(1, 'Código é obrigatório').transform((val) => val.trim().toUpperCase()),
  currentTotal: z.number().nonnegative(),
});

export const extendTrialSchema = z.object({
  days: z.number().int().positive().max(365),
});

export type UpdatePlatformSettingsDTO = z.infer<typeof updatePlatformSettingsSchema>;
export type CreateVoucherDTO = z.infer<typeof createVoucherSchema>;
export type UpdateVoucherDTO = z.infer<typeof updateVoucherSchema>;
export type ValidateVoucherDTO = z.infer<typeof validateVoucherSchema>;
export type ExtendTrialDTO = z.infer<typeof extendTrialSchema>;
