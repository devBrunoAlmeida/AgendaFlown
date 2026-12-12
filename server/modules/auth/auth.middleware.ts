import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authService } from './auth.service';
import { AuthTokenPayload, StepUpTokenPayload } from './auth.dto';
import { db } from '../../db';

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
      stepUp?: StepUpTokenPayload;
    }
  }
}

function isTokenExpiredError(err: unknown): boolean {
  return err instanceof jwt.TokenExpiredError || (err as { name?: string })?.name === 'TokenExpiredError';
}

export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      error: 'Autenticação necessária.',
      code: 'TOKEN_MISSING',
      message: 'Token de acesso JWT ausente. Forneça o cabeçalho Authorization: Bearer <token>',
    });
  }

  try {
    const payload = authService.verifyToken(token);
    req.user = payload;
    next();
  } catch (err: unknown) {
    if (isTokenExpiredError(err)) {
      const decoded = jwt.decode(token) as { purpose?: string } | null;
      if (decoded?.purpose === 'SUPER_ADMIN_STEP_UP') {
        return res.status(401).json({
          error: 'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
          code: 'STEP_UP_EXPIRED',
        });
      }
      return res.status(401).json({
        error: 'Sessão expirada. Faça login novamente.',
        code: 'TOKEN_EXPIRED',
      });
    }

    return res.status(401).json({
      error: 'Token inválido.',
      code: 'TOKEN_INVALID',
    });
  }
}

export const authenticateJWT = authenticateToken;

function extractStepUpToken(req: Request): string | null {
  const raw = req.headers['x-step-up-token'];
  if (typeof raw === 'string' && raw.trim()) {
    return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
  }
  return null;
}

/**
 * Valida o token de elevação do Cofre Master (Step-Up Auth) quando enviado via X-Step-Up-Token.
 * Se expirado ou inválido, retorna HTTP 401 com código distinto (STEP_UP_EXPIRED / STEP_UP_INVALID)
 * para re-bloquear apenas o Cofre Master sem derrubar a sessão principal do usuário.
 */
export function validateStepUpTokenIfPresent(req: Request, res: Response, next: NextFunction) {
  const stepUpToken = extractStepUpToken(req);
  if (!stepUpToken) {
    return next();
  }

  try {
    const payload = authService.verifyStepUpToken(stepUpToken);
    if (req.user && payload.userId !== req.user.userId) {
      return res.status(401).json({
        error: 'Token de elevação do Cofre Master inválido.',
        code: 'STEP_UP_INVALID',
      });
    }
    req.stepUp = payload;
    return next();
  } catch (err: unknown) {
    if (isTokenExpiredError(err)) {
      return res.status(401).json({
        error: 'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
        code: 'STEP_UP_EXPIRED',
      });
    }
    return res.status(401).json({
      error: 'Token de elevação do Cofre Master inválido.',
      code: 'STEP_UP_INVALID',
    });
  }
}

/**
 * Middleware estrito de Step-Up Auth para rotas que exigem token de elevação ativo do Cofre Master.
 */
export function requireStepUpAuth(req: Request, res: Response, next: NextFunction) {
  const stepUpToken = extractStepUpToken(req);
  if (!stepUpToken) {
    return res.status(401).json({
      error: 'Autenticação do Cofre Master necessária. Confirme sua senha Master.',
      code: 'STEP_UP_REQUIRED',
    });
  }
  return validateStepUpTokenIfPresent(req, res, next);
}

export function requireRole(allowedRoles: Array<'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE' | 'PROFISSIONAL'>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    // SUPER_ADMIN has access to everything by default, unless specific
    if (req.user.role === 'SUPER_ADMIN' || allowedRoles.includes(req.user.role)) {
      return next();
    }

    return res.status(403).json({
      error: 'Acesso negado',
      message: `Seu perfil (${req.user.role}) não tem permissão para acessar este recurso. Requer: ${allowedRoles.join(', ')}.`,
    });
  };
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (token) {
    try {
      req.user = authService.verifyToken(token);
    } catch {
      // Ignore token failure on optional auth
    }
  }
  next();
}

/**
 * Helper que verifica se o usuário autenticado tem vínculo legítimo (Proprietário ou Profissional)
 * com um determinado salonId.
 */
export function userOwnsOrBelongsToSalon(user: AuthTokenPayload, targetSalonId: string): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.salonId && user.salonId === targetSalonId) return true;

  // Verifica se o usuário é proprietário (ownerUserId) do salão no banco
  const salon = db.getSalons().find((s) => s.id === targetSalonId);
  if (salon && (salon.ownerUserId === user.userId || salon.email.toLowerCase() === user.email.toLowerCase())) {
    return true;
  }

  // Se for profissional, verifica se o cadastro profissional dele pertence ao salão
  if (user.role === 'PROFISSIONAL' && user.professionalId) {
    const prof = db.getProfessionals().find((p) => p.id === user.professionalId);
    if (prof && prof.salonId === targetSalonId) return true;
  }

  return false;
}

/**
 * Middleware Anti-IDOR e Isolamento Estrito Multi-Tenant:
 * Nunca confia cegamente no salonId enviado em req.body, req.query ou req.params.
 * Valida se o userId do JWT realmente possui permissão sobre o salonId alvo e força o escopo autorizado.
 */
export function verifyTenantOwnership(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Autenticação necessária',
      message: 'Sessão inválida para verificação de isolamento Multi-Tenant.',
    });
  }

  if (req.user.role === 'SUPER_ADMIN') {
    return next();
  }

  const candidateSalonId =
    (req.body && typeof req.body.salonId === 'string' ? req.body.salonId : undefined) ||
    (req.query && typeof req.query.salonId === 'string' ? (req.query.salonId as string) : undefined);

  if (candidateSalonId) {
    if (!userOwnsOrBelongsToSalon(req.user, candidateSalonId)) {
      return res.status(403).json({
        error: 'Acesso negado (Proteção Anti-IDOR)',
        message: 'Você não possui permissão para acessar ou modificar dados de outro estabelecimento.',
      });
    }
  } else if (req.user.salonId) {
    // Injeta automaticamente o salonId do token JWT para garantir isolamento
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      req.body.salonId = req.user.salonId;
    }
    if (req.query && typeof req.query === 'object') {
      req.query.salonId = req.user.salonId;
    }
  }

  next();
}
