import { Router, Request, Response } from 'express';
import { AuthService, authService } from './auth.service';
import { validate } from '../../common/validate.middleware';
import { authenticateToken, requireRole } from './auth.middleware';
import { authLimiter, passwordRecoveryLimiter } from '../../middlewares/rateLimiter';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifySuperAdminSchema,
} from './auth.dto';

export class AuthController {
  public router = Router();

  constructor(private service: AuthService = authService) {
    this.initRoutes();
  }

  private initRoutes(): void {
    // Public auth routes protected by strict rate limiter (5 req / 15 min)
    this.router.post('/login', authLimiter, validate({ body: loginSchema }), this.login.bind(this));
    this.router.post('/register', validate({ body: registerSchema }), this.register.bind(this));
    this.router.post(
      '/forgot-password',
      passwordRecoveryLimiter,
      validate({ body: forgotPasswordSchema }),
      this.forgotPassword.bind(this)
    );
    this.router.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), this.resetPassword.bind(this));

    // Protected routes (Current User)
    this.router.get('/me', authenticateToken, this.getCurrentUser.bind(this));
    this.router.put('/profile', authenticateToken, validate({ body: updateProfileSchema }), this.updateProfile.bind(this));
    this.router.put('/change-password', authenticateToken, validate({ body: changePasswordSchema }), this.changePassword.bind(this));
    this.router.post(
      '/verify-super-admin',
      authLimiter,
      authenticateToken,
      requireRole(['SUPER_ADMIN']),
      validate({ body: verifySuperAdminSchema }),
      this.verifySuperAdmin.bind(this)
    );

    // Admin-only management route
    this.router.get(
      '/accounts',
      authenticateToken,
      requireRole(['SUPER_ADMIN', 'ADMIN']),
      this.listAccounts.bind(this)
    );
  }

  public async login(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.service.login(req.body);
      res.json(result);
    } catch (err: any) {
      res.status(401).json({ error: err.message || 'Falha na autenticação' });
    }
  }

  public async register(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.service.register(req.body);
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Falha no cadastro' });
    }
  }

  public async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.service.requestPasswordReset(req.body, req.ip);
      res.status(200).json(result);
    } catch (err: any) {
      console.error('[AuthController] Erro interno em /forgot-password:', err?.message || err);
      res.status(200).json({
        message: 'Se o e-mail estiver cadastrado, enviaremos um código de verificação.',
      });
    }
  }

  public async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.service.resetPassword(req.body, req.ip);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Erro ao redefinir senha' });
    }
  }

  public getCurrentUser(req: Request, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Não autenticado' });
        return;
      }
      const profile = this.service.getProfile(req.user.userId);
      res.json(profile);
    } catch (err: any) {
      res.status(404).json({ error: err.message });
    }
  }

  public updateProfile(req: Request, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Não autenticado' });
        return;
      }
      const updated = this.service.updateProfile(req.user.userId, req.body);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public async changePassword(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Não autenticado' });
        return;
      }
      await this.service.changePassword(req.user.userId, req.body);
      res.json({ success: true, message: 'Senha alterada com sucesso.' });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  public async verifySuperAdmin(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Não autenticado' });
        return;
      }
      const result = await this.service.verifySuperAdminAccess(req.user.userId, req.body.password, req.ip);
      res.json(result);
    } catch (err: any) {
      res.status(403).json({ error: err.message || 'Acesso negado ao Cofre Master' });
    }
  }

  public listAccounts(_req: Request, res: Response): void {
    try {
      const accounts = this.service.listAccounts();
      res.json(accounts);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}

export const authController = new AuthController();
