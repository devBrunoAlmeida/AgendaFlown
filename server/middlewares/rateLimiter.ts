import rateLimit from 'express-rate-limit';

/**
 * Limitador estrito para rotas de autenticação e recuperação de senha:
 * Máximo de 5 requisições a cada 15 minutos por IP.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: process.env.NODE_ENV === 'production' ? 5 : 30,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Muitas tentativas de autenticação',
    message:
      'Detectamos múltiplas tentativas seguidas. Por segurança, aguarde 15 minutos antes de tentar novamente.',
  },
});

/**
 * Limitador dedicado para solicitação de código OTP (/forgot-password):
 * Conta TODAS as requisições (incluindo HTTP 200 genérico) para impedir spam de e-mail/WhatsApp.
 */
export const passwordRecoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: process.env.NODE_ENV === 'production' ? 5 : 30,
  skipSuccessfulRequests: false,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Muitas solicitações de recuperação de senha',
    message:
      'Muitas solicitações de recuperação de senha. Por segurança, aguarde 15 minutos antes de tentar novamente.',
  },
});

/**
 * Limitador para a rota pública de solicitação de agendamento:
 * Máximo de 10 agendamentos por hora por IP para evitar flood na esteira de triagem.
 */
export const publicBookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Limite de agendamentos excedido',
    message:
      'Você atingiu o limite máximo de solicitações de agendamento por hora. Aguarde alguns minutos ou entre em contato via WhatsApp.',
  },
});

/**
 * Limitador global para as rotas da API (/api/*):
 * Protege contra abuso automatizado e DoS de camada de aplicação.
 */
export const apiGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Limite de requisições excedido',
    message: 'Muitas requisições enviadas em curto período. Aguarde alguns instantes.',
  },
});
