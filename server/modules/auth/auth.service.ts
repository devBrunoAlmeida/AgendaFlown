import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { AuthRepository, authRepository } from './auth.repository';
import {
  LoginDTO,
  RegisterDTO,
  UpdateProfileDTO,
  ChangePasswordDTO,
  ForgotPasswordDTO,
  ResetPasswordDTO,
  AuthTokenPayload,
  StepUpTokenPayload,
} from './auth.dto';
import { UserAccount } from '../../../src/types';
import { auditService } from '../audit/audit.service';
import { db } from '../../db';
import { mailerService } from '../notifications/mailer.service';
import { evolutionClient } from '../notifications/evolution.client';

function getJwtSecret(): string {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        '[FATAL SECURITY] A variável de ambiente JWT_SECRET não está definida em produção.'
      );
    }
    return 'dev_only_ephemeral_jwt_secret_not_for_production';
  }
  return secret;
}

const JWT_EXPIRES_IN = '8h';
const STEP_UP_EXPIRES_IN = '15m';
const RESET_CODE_TTL_MINUTES = 15;
const RESET_CODE_TTL_MS = RESET_CODE_TTL_MINUTES * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;
const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'Se o e-mail estiver cadastrado, enviaremos um código de verificação.';

interface StoredResetCode {
  codeHash: string;
  salt: string;
  expiresAt: number;
  failedAttempts: number;
}

const MASTER_CREATOR_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL || 'admin@exemplo.com'
)
  .toLowerCase()
  .trim();

export class AuthService {
  private resetCodes = new Map<string, StoredResetCode>();

  constructor(private repository: AuthRepository = authRepository) {}

  public async login(dto: LoginDTO): Promise<{ user: Omit<UserAccount, 'password'>; token: string }> {
    const user = this.repository.findByEmail(dto.email);
    if (!user) {
      throw new Error('E-mail ou senha incorretos.');
    }

    const isValid = await user.verifyPassword(dto.password);
    if (!isValid) {
      throw new Error('E-mail ou senha incorretos.');
    }

    const payload: AuthTokenPayload = {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      professionalId: user.professionalId,
      salonId: user.salonId,
    };

    const token = this.generateToken(payload);

    return {
      user: user.toSafeJSON(),
      token,
    };
  }

  public async register(dto: RegisterDTO): Promise<{ user: Omit<UserAccount, 'password'>; token: string }> {
    const existing = this.repository.findByEmail(dto.email);
    if (existing) {
      throw new Error('Já existe uma conta cadastrada com este e-mail.');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.password, salt);

    const safeRole: UserAccount['role'] =
      dto.email.toLowerCase().trim() === MASTER_CREATOR_EMAIL
        ? 'SUPER_ADMIN'
        : dto.role === 'PROFISSIONAL'
        ? 'PROFISSIONAL'
        : 'ASSINANTE';

    const newUser: UserAccount = {
      id: `usr_${Date.now()}`,
      name: dto.name,
      email: dto.email,
      password: hashedPassword,
      role: safeRole,
      avatarUrl: dto.avatarUrl,
      phone: dto.phone,
      professionalId: dto.professionalId,
      salonId: dto.salonId,
      createdAt: new Date().toISOString(),
    };

    const created = this.repository.create(newUser);

    const payload: AuthTokenPayload = {
      userId: created.id,
      name: created.name,
      email: created.email,
      role: created.role,
      professionalId: created.professionalId,
      salonId: created.salonId,
    };

    const token = this.generateToken(payload);

    return {
      user: created.toSafeJSON(),
      token,
    };
  }

  public getProfile(userId: string): Omit<UserAccount, 'password'> {
    const user = this.repository.findById(userId);
    if (!user) {
      throw new Error('Usuário não encontrado.');
    }
    return user.toSafeJSON();
  }

  public updateProfile(userId: string, dto: UpdateProfileDTO): Omit<UserAccount, 'password'> {
    const updated = this.repository.update(userId, dto);
    if (!updated) {
      throw new Error('Usuário não encontrado para atualização.');
    }
    return updated.toSafeJSON();
  }

  public async changePassword(userId: string, dto: ChangePasswordDTO): Promise<void> {
    const user = this.repository.findById(userId);
    if (!user) {
      throw new Error('Usuário não encontrado.');
    }

    const isValid = await user.verifyPassword(dto.currentPassword);
    if (!isValid) {
      throw new Error('Senha atual incorreta.');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.newPassword, salt);

    this.repository.update(userId, { password: hashedPassword });
  }

  public async verifySuperAdminAccess(
    userId: string,
    password: string,
    ip?: string
  ): Promise<{ verified: boolean; stepUpToken: string }> {
    const user = this.repository.findById(userId);
    if (!user) {
      throw new Error('Usuário não encontrado.');
    }

    if (user.role !== 'SUPER_ADMIN' || user.email.toLowerCase().trim() !== MASTER_CREATOR_EMAIL) {
      auditService.record({
        userId,
        action: 'SUPER_ADMIN_VAULT_FAILED',
        ip,
        details: 'Tentativa de acesso ao Cofre Master por usuário sem privilégio SUPER_ADMIN.',
      });
      throw new Error('Acesso negado: Esta conta não possui privilégios de Criador da Plataforma.');
    }

    const isValid = await user.verifyPassword(password);
    if (!isValid) {
      auditService.record({
        userId,
        action: 'SUPER_ADMIN_VAULT_FAILED',
        ip,
        details: 'Falha de senha na verificação Step-Up Auth do Cofre Master.',
      });
      throw new Error('Senha Master incorreta. Acesso ao cofre bloqueado.');
    }

    const stepUpToken = this.generateStepUpToken({
      userId: user.id,
      email: user.email,
      role: 'SUPER_ADMIN',
      purpose: 'SUPER_ADMIN_STEP_UP',
    });

    auditService.record({
      userId,
      action: 'SUPER_ADMIN_VAULT_UNLOCK',
      ip,
      details: 'Cofre Master Admin desbloqueado com sucesso via Step-Up Auth.',
    });

    return { verified: true, stepUpToken };
  }

  private hashResetCode(code: string, salt: string): string {
    return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
  }

  private verifyResetCode(inputCode: string, stored: StoredResetCode): boolean {
    const candidateHash = this.hashResetCode(inputCode, stored.salt);
    const candidateBuf = Buffer.from(candidateHash, 'hex');
    const storedBuf = Buffer.from(stored.codeHash, 'hex');
    if (candidateBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, storedBuf);
  }

  private pruneExpiredResetCodes(): void {
    const now = Date.now();
    for (const [emailKey, entry] of this.resetCodes.entries()) {
      if (now > entry.expiresAt) {
        this.resetCodes.delete(emailKey);
      }
    }
  }

  private resolveWhatsAppInstanceForUser(salonId?: string): string | null {
    const evolutionKey = (process.env.EVOLUTION_API_KEY || '').trim();
    if (!evolutionKey) return null;

    if (salonId) {
      const userSalon = db.getSalons().find((s) => s.id === salonId);
      if (userSalon && (userSalon.whatsappStatus === 'OPEN' || userSalon.whatsappConnected)) {
        return userSalon.whatsappInstanceName || `agendaflow-${userSalon.id}`;
      }
    }

    const systemInstance = (process.env.EVOLUTION_SYSTEM_INSTANCE || '').trim();
    return systemInstance || null;
  }

  public async requestPasswordReset(
    dto: ForgotPasswordDTO,
    ip?: string
  ): Promise<{ message: string }> {
    const cleanEmail = dto.email.toLowerCase().trim();
    this.pruneExpiredResetCodes();

    const user = this.repository.findByEmail(cleanEmail);
    if (!user) {
      return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
    }

    // Gera OTP criptograficamente seguro de 6 dígitos e invalida qualquer código anterior
    const code = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = this.hashResetCode(code, salt);
    const expiresAt = Date.now() + RESET_CODE_TTL_MS;

    this.resetCodes.set(cleanEmail, {
      codeHash,
      salt,
      expiresAt,
      failedAttempts: 0,
    });

    auditService.record({
      userId: user.id,
      salonId: user.salonId,
      action: 'PASSWORD_RESET_REQUESTED',
      targetId: user.id,
      ip,
      details: `Solicitação de código OTP de recuperação registrada para ${cleanEmail}.`,
    });

    const smtpConfigured = mailerService.isConfigured();
    let delivered = false;

    if (smtpConfigured) {
      const emailResult = await mailerService.sendPasswordResetOtp({
        to: cleanEmail,
        code,
        expiresInMinutes: RESET_CODE_TTL_MINUTES,
      });
      if (emailResult.sent) {
        delivered = true;
      } else {
        console.error(
          `[Auth] Falha ao enviar OTP por SMTP para ${cleanEmail}: ${emailResult.error || 'Erro desconhecido'}`
        );
      }
    }

    // Fallback opcional via Evolution API (WhatsApp) se o usuário tiver telefone e instância conectada
    const cleanPhoneDigits = (user.phone || '').replace(/\D/g, '');
    if (!delivered && cleanPhoneDigits.length >= 10) {
      const whatsappInstance = this.resolveWhatsAppInstanceForUser(user.salonId);
      if (whatsappInstance) {
        const waText = [
          '🔐 *AgendaFlow — Recuperação de Senha*',
          '',
          `Seu código de verificação é: *${code}*`,
          '',
          `Válido por ${RESET_CODE_TTL_MINUTES} minutos e de uso único.`,
          'Se você não solicitou esta alteração, ignore esta mensagem.',
        ].join('\n');

        const waResult = await evolutionClient.sendText(whatsappInstance, user.phone!, waText);
        if (waResult.sent) {
          delivered = true;
        } else {
          console.warn(
            `[Auth] Fallback WhatsApp OTP não enviado para ${cleanEmail}: ${waResult.error || 'Instância indisponível'}`
          );
        }
      }
    }

    // Modo desenvolvimento sem SMTP configurado: exibe apenas no terminal do servidor (nunca na resposta HTTP)
    if (process.env.NODE_ENV !== 'production' && !smtpConfigured) {
      console.info(
        `[Auth DEV] Código OTP de recuperação para ${cleanEmail}: ${code} (válido por ${RESET_CODE_TTL_MINUTES} minutos)`
      );
    } else if (!delivered) {
      console.warn(
        `[Auth] Código OTP gerado para ${cleanEmail}, mas nenhum canal de entrega (SMTP/WhatsApp) conseguiu enviá-lo.`
      );
    }

    return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
  }

  public async resetPassword(
    dto: ResetPasswordDTO,
    ip?: string
  ): Promise<{ success: boolean; message: string }> {
    const cleanEmail = dto.email.toLowerCase().trim();
    const user = this.repository.findByEmail(cleanEmail);
    const stored = this.resetCodes.get(cleanEmail);

    if (!user || !stored) {
      throw new Error('Código de verificação inválido ou expirado. Solicite um novo código.');
    }

    if (Date.now() > stored.expiresAt) {
      this.resetCodes.delete(cleanEmail);
      throw new Error('O código de verificação expirou (limite de 15 minutos). Solicite um novo código.');
    }

    if (!this.verifyResetCode(dto.code.trim(), stored)) {
      stored.failedAttempts += 1;
      if (stored.failedAttempts >= MAX_RESET_ATTEMPTS) {
        this.resetCodes.delete(cleanEmail);
        auditService.record({
          userId: user.id,
          salonId: user.salonId,
          action: 'PASSWORD_RESET_LOCKED',
          targetId: user.id,
          ip,
          details: `Código OTP invalidado após ${MAX_RESET_ATTEMPTS} tentativas inválidas para ${cleanEmail}.`,
        });
        throw new Error(
          `Limite de ${MAX_RESET_ATTEMPTS} tentativas inválidas atingido. Por segurança, o código foi invalidado. Solicite um novo código.`
        );
      }
      this.resetCodes.set(cleanEmail, stored);
      throw new Error(
        `Código de verificação inválido. Restam ${MAX_RESET_ATTEMPTS - stored.failedAttempts} tentativa(s).`
      );
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.newPassword, salt);

    this.repository.update(user.id, { password: hashedPassword });
    // Uso único: invalida imediatamente após redefinição
    this.resetCodes.delete(cleanEmail);

    auditService.record({
      userId: user.id,
      salonId: user.salonId,
      action: 'PASSWORD_RESET_COMPLETED',
      targetId: user.id,
      ip,
      details: `Redefinição de senha concluída via código de uso único para ${cleanEmail}.`,
    });

    return {
      success: true,
      message: 'Sua senha foi redefinida com sucesso!',
    };
  }

  public listAccounts(): Omit<UserAccount, 'password'>[] {
    return this.repository.findAll().map((u) => u.toSafeJSON());
  }

  public generateToken(payload: AuthTokenPayload): string {
    return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
  }

  public verifyToken(token: string): AuthTokenPayload {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload & { purpose?: string };
    if (decoded.purpose === 'SUPER_ADMIN_STEP_UP') {
      throw new jwt.JsonWebTokenError('Token de elevação não é válido como token de sessão principal.');
    }
    return decoded;
  }

  public generateStepUpToken(payload: StepUpTokenPayload): string {
    return jwt.sign(payload, getJwtSecret(), { expiresIn: STEP_UP_EXPIRES_IN });
  }

  public verifyStepUpToken(token: string): StepUpTokenPayload {
    const decoded = jwt.verify(token, getJwtSecret()) as Partial<StepUpTokenPayload>;
    if (decoded.purpose !== 'SUPER_ADMIN_STEP_UP' || decoded.role !== 'SUPER_ADMIN' || !decoded.userId) {
      throw new jwt.JsonWebTokenError('Token de elevação do Cofre Master inválido.');
    }
    return decoded as StepUpTokenPayload;
  }
}

export const authService = new AuthService();
