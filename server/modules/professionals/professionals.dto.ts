import { z } from 'zod';

export const createProfessionalSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  name: z.string().min(2, 'O nome deve ter no mínimo 2 caracteres').max(100, 'Nome muito longo'),
  role: z.string().min(2, 'O cargo/especialidade deve ter no mínimo 2 caracteres').default('Especialista'),
  phone: z.string().optional().default(''),
  email: z.string().email('E-mail em formato inválido').optional().or(z.literal('')),
  avatarUrl: z.string().optional().or(z.literal('')),
  bio: z.string().max(500, 'A biografia deve ter no máximo 500 caracteres').optional().default(''),
  services: z.array(z.string()).optional().default(['*']),
  isActive: z.boolean().optional().default(true),
  color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Cor deve estar em formato hexadecimal (#RRGGBB)').optional().default('#10b981'),
  serviceCommissionRate: z.number().min(0).max(100).optional().default(0),
  productCommissionRate: z.number().min(0).max(100).optional().default(0),
});

export const updateCommissionRulesSchema = z.object({
  serviceCommissionRate: z.number().min(0, 'Mínimo 0%').max(100, 'Máximo 100%'),
  productCommissionRate: z.number().min(0, 'Mínimo 0%').max(100, 'Máximo 100%'),
});

export const updateProfessionalSchema = createProfessionalSchema.partial();

export const professionalIdParamSchema = z.object({
  id: z.string().min(1, 'ID do profissional obrigatório'),
});

export type CreateProfessionalDTO = z.infer<typeof createProfessionalSchema>;
export type UpdateProfessionalDTO = z.infer<typeof updateProfessionalSchema>;
