import { z } from 'zod';

export const createServiceSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  name: z.string().min(2, 'O nome do serviço deve ter no mínimo 2 caracteres').max(100),
  description: z.string().max(500, 'A descrição deve ter no máximo 500 caracteres').optional().default(''),
  durationMinutes: z.number().int().min(5, 'A duração mínima é de 5 minutos').max(480, 'Duração máxima de 8 horas').default(45),
  price: z.number().min(0, 'O valor deve ser maior ou igual a zero'),
  category: z.string().min(1, 'Categoria é obrigatória').default('Geral'),
  isActive: z.boolean().optional().default(true),
  color: z.string().optional(),
});

export const updateServiceSchema = createServiceSchema.partial();

export const serviceIdParamSchema = z.object({
  id: z.string().min(1, 'ID do serviço é obrigatório'),
});

export type CreateServiceDTO = z.infer<typeof createServiceSchema>;
export type UpdateServiceDTO = z.infer<typeof updateServiceSchema>;
