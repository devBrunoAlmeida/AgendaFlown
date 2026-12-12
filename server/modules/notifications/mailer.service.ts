import nodemailer, { Transporter } from 'nodemailer';

export interface SendPasswordResetEmailParams {
  to: string;
  code: string;
  expiresInMinutes: number;
}

export class MailerService {
  private get host(): string {
    return (process.env.SMTP_HOST || '').trim();
  }

  private get port(): number {
    const parsed = Number(process.env.SMTP_PORT || 587);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 587;
  }

  private get user(): string {
    return (process.env.SMTP_USER || '').trim();
  }

  private get pass(): string {
    return (process.env.SMTP_PASS || '').trim();
  }

  private get from(): string {
    const configured = (process.env.SMTP_FROM || '').trim();
    if (configured) return configured;
    if (this.user) return `AgendaFlow <${this.user}>`;
    return 'AgendaFlown <no-reply@exemplo.com>';
  }

  private get secure(): boolean {
    const raw = (process.env.SMTP_SECURE || '').trim().toLowerCase();
    if (raw === 'true' || raw === '1') return true;
    if (raw === 'false' || raw === '0') return false;
    return this.port === 465;
  }

  public isConfigured(): boolean {
    return Boolean(this.host);
  }

  private createTransporter(): Transporter {
    return nodemailer.createTransport({
      host: this.host,
      port: this.port,
      secure: this.secure,
      auth:
        this.user || this.pass
          ? {
              user: this.user,
              pass: this.pass,
            }
          : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }

  public async sendPasswordResetOtp(
    params: SendPasswordResetEmailParams
  ): Promise<{ sent: boolean; messageId?: string; error?: string }> {
    if (!this.isConfigured()) {
      return { sent: false, error: 'SMTP não configurado.' };
    }

    const { to, code, expiresInMinutes } = params;
    const subject = 'AgendaFlow — Código de verificação para recuperação de senha';
    const text = [
      'Você solicitou a redefinição de senha da sua conta no AgendaFlow.',
      '',
      `Seu código de verificação de 6 dígitos é: ${code}`,
      '',
      `Este código é válido por ${expiresInMinutes} minutos e pode ser utilizado apenas uma vez.`,
      'Se você não solicitou esta alteração, ignore este e-mail com segurança.',
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; padding: 32px 16px; color: #0F172A;">
        <div style="max-width: 480px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 28px;">
          <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800; color: #0F172A;">Recuperação de Senha</h2>
          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
            Recebemos uma solicitação para redefinir a senha da sua conta no <strong>AgendaFlow</strong>. Use o código abaixo para continuar:
          </p>
          <div style="text-align: center; background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 12px; padding: 18px 12px; margin-bottom: 20px;">
            <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 28px; font-weight: 800; letter-spacing: 0.35em; color: #059669;">
              ${code}
            </span>
          </div>
          <p style="margin: 0 0 8px; font-size: 13px; line-height: 1.5; color: #475569;">
            Este código é de uso único e expira em <strong>${expiresInMinutes} minutos</strong>.
          </p>
          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #64748B;">
            Se você não solicitou a recuperação de senha, nenhuma ação é necessária — sua senha atual continua protegida.
          </p>
        </div>
      </div>
    `.trim();

    try {
      const transporter = this.createTransporter();
      const info = await transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
        html,
      });
      return { sent: true, messageId: info.messageId };
    } catch (err: any) {
      return {
        sent: false,
        error: err?.message || 'Falha ao enviar e-mail via SMTP.',
      };
    }
  }
}

export const mailerService = new MailerService();
