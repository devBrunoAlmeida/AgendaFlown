import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('E-mail em formato inválido').transform((val) => val.toLowerCase().trim()),
  password: z.string().min(1, 'A senha é obrigatória'),
});

export const registerSchema = z.object({
  name: z.string().min(2, 'O nome deve ter no mínimo 2 caracteres').max(100),
  email: z.string().email('E-mail em formato inválido').transform((val) => val.toLowerCase().trim()),
  password: z.string().min(3, 'A senha deve ter no mínimo 3 caracteres'),
  role: z.enum(['ASSINANTE', 'PROFISSIONAL']).default('ASSINANTE'),
  phone: z.string().optional(),
  avatarUrl: z.string().optional().or(z.literal('')),
  professionalId: z.string().optional(),
  salonId: z.string().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2, 'O nome deve ter no mínimo 2 caracteres').optional(),
  phone: z.string().optional(),
  avatarUrl: z.string().optional().or(z.literal('')),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Senha atual é obrigatória'),
  newPassword: z.string().min(3, 'A nova senha deve ter no mínimo 3 caracteres'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('E-mail em formato inválido').transform((val) => val.toLowerCase().trim()),
});

export const resetPasswordSchema = z.object({
  email: z.string().email('E-mail em formato inválido').transform((val) => val.toLowerCase().trim()),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'O código de verificação deve conter exatamente 6 dígitos numéricos'),
  newPassword: z.string().min(3, 'A nova senha deve ter no mínimo 3 caracteres'),
});

export const verifySuperAdminSchema = z.object({
  password: z.string().min(1, 'A senha do Super Usuário é obrigatória'),
});

export type LoginDTO = z.infer<typeof loginSchema>;
export type RegisterDTO = z.infer<typeof registerSchema>;
export type UpdateProfileDTO = z.infer<typeof updateProfileSchema>;
export type ChangePasswordDTO = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordDTO = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDTO = z.infer<typeof resetPasswordSchema>;
export type VerifySuperAdminDTO = z.infer<typeof verifySuperAdminSchema>;

export interface AuthTokenPayload {
  userId: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE' | 'PROFISSIONAL';
  professionalId?: string;
  salonId?: string;
}

export interface StepUpTokenPayload {
  userId: string;
  email: string;
  role: 'SUPER_ADMIN';
  purpose: 'SUPER_ADMIN_STEP_UP';
}
