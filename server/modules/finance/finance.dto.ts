import { z } from 'zod';

export const createTransactionSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  appointmentId: z.string().optional(),
  professionalId: z.string().optional(),
  professionalName: z.string().optional(),
  type: z.enum(['ENTRADA', 'SAIDA']),
  category: z
    .enum([
      'SERVICO',
      'PRODUTO',
      'ALUGUEL',
      'FORNECEDOR',
      'EQUIPAMENTO',
      'COMISSAO',
      'INSUMOS',
      'MARKETING',
      'OUTROS',
    ])
    .default('OUTROS'),
  description: z.string().min(2, 'Descrição é obrigatória').max(200),
  amount: z.number().positive('Valor do lançamento deve ser maior que zero'),
  paymentMethod: z.enum(['PIX', 'CREDITO', 'DEBITO', 'DINHEIRO']).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
  createdAt: z.string().optional(),
  status: z.enum(['ATIVO', 'ESTORNADO']).optional(),
});

export const reverseTransactionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Informe um motivo válido para o estorno (mínimo de 3 caracteres).')
    .max(300, 'O motivo do estorno pode ter no máximo 300 caracteres.'),
});

export const recordDailyClosingSchema = z.object({
  id: z.string().optional(),
  salonId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data do fechamento deve estar no formato YYYY-MM-DD'),
  closedBy: z.string().min(2, 'Nome do responsável pelo fechamento é obrigatório'),
  openingBalance: z.number().min(0).default(0),
  totalInflow: z.number().min(0).default(0),
  totalOutflow: z.number().min(0).default(0),
  netBalance: z.number().default(0),
  appointmentsCount: z.number().int().min(0).default(0),
  paymentBreakdown: z.array(
    z.object({
      method: z.enum(['PIX', 'CREDITO', 'DEBITO', 'DINHEIRO']),
      label: z.string(),
      amount: z.number().min(0),
      count: z.number().int().min(0),
    })
  ),
  cashExpected: z.number().default(0),
  cashCounted: z.number().min(0, 'Valor de dinheiro físico na gaveta não pode ser negativo'),
  cashDifference: z.number().default(0),
  notes: z.string().max(500).optional(),
});

export type CreateTransactionDTO = z.infer<typeof createTransactionSchema>;
export type ReverseTransactionDTO = z.infer<typeof reverseTransactionSchema>;
export type RecordDailyClosingDTO = z.infer<typeof recordDailyClosingSchema>;
