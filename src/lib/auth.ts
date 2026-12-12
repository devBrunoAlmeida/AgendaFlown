export const SESSION_EXPIRED_EVENT = 'agendaflow:session-expired';
export const STEP_UP_EXPIRED_EVENT = 'agendaflow:step-up-expired';
export const DEFAULT_SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Faça login novamente.';
export const TOKEN_EXPIRATION_BUFFER_MS = 5000;

export interface JwtPayload {
  exp?: number;
  iat?: number;
  purpose?: string;
  [key: string]: unknown;
}

export interface SessionExpiredEventDetail {
  code?: string;
  reason?: string;
}

/**
 * Decodifica o payload (segmento central) de um JWT em base64url sem dependências externas.
 */
export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as JwtPayload) : null;
  } catch {
    return null;
  }
}

/**
 * Retorna o timestamp de expiração (`exp`) do JWT em milissegundos (epoch ms),
 * ou `null` caso o token seja inválido ou não possua `exp` numérico.
 */
export function getTokenExpirationMs(token: string | null | undefined): number | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return null;
  }
  return payload.exp * 1000;
}

/**
 * Verifica se o JWT está expirado considerando uma margem de segurança padrão de 5 segundos.
 */
export function isTokenExpired(
  token: string | null | undefined,
  bufferMs: number = TOKEN_EXPIRATION_BUFFER_MS
): boolean {
  const expMs = getTokenExpirationMs(token);
  if (expMs === null) {
    return true;
  }
  return Date.now() + Math.max(0, bufferMs) >= expMs;
}

/**
 * Dispara o evento global `agendaflow:session-expired` para que o orquestrador (`App.tsx`)
 * encerre a sessão com segurança e redirecione para o login.
 */
export function notifySessionExpired(detail?: SessionExpiredEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<SessionExpiredEventDetail>(SESSION_EXPIRED_EVENT, {
      detail: {
        code: detail?.code || 'TOKEN_EXPIRED',
        reason: detail?.reason || DEFAULT_SESSION_EXPIRED_MESSAGE,
      },
    })
  );
}

/**
 * Dispara evento isolado quando o token de elevação do Cofre Master (Step-Up Auth) expira,
 * re-bloqueando apenas o cofre sem derrubar a sessão principal do usuário.
 */
export function notifyStepUpExpired(detail?: SessionExpiredEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<SessionExpiredEventDetail>(STEP_UP_EXPIRED_EVENT, {
      detail: {
        code: detail?.code || 'STEP_UP_EXPIRED',
        reason:
          detail?.reason ||
          'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.',
      },
    })
  );
}
