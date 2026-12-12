import { z } from 'zod';

export const queryCommissionsSummarySchema = z.object({
  salonId: z.string().optional(),
  professionalId: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inicial deve ser YYYY-MM-DD').optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data final deve ser YYYY-MM-DD').optional(),
});

export const createCommissionPayoutSchema = z.object({
  salonId: z.string().optional(),
  professionalId: z.string().min(1, 'ID do profissional é obrigatório'),
  paymentMethod: z.enum(['PIX', 'CREDITO', 'DEBITO', 'DINHEIRO']).default('PIX'),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Início do período deve ser YYYY-MM-DD'),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fim do período deve ser YYYY-MM-DD'),
  recordIds: z.array(z.string()).optional(),
  notes: z.string().max(500).optional(),
});

export type QueryCommissionsSummaryDTO = z.infer<typeof queryCommissionsSummarySchema>;
export type CreateCommissionPayoutDTO = z.infer<typeof createCommissionPayoutSchema>;
