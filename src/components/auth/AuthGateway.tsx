import React, { useState } from 'react';
import {
  Sparkles,
  Lock,
  LogIn,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Scissors,
  Store,
  Mail,
  AlertCircle,
  KeyRound,
  Clock,
} from 'lucide-react';
import { UserAccount } from '../../types';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';

interface AuthGatewayProps {
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  onQuickLogin: (account: UserAccount) => void;
  onGoToPublicBooking: () => void;
  sessionExpiredMessage?: string | null;
  onDismissSessionNotice?: () => void;
}

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  onQuickLogin,
  onGoToPublicBooking,
  sessionExpiredMessage,
  onDismissSessionNotice,
}) => {
  const [authView, setAuthView] = useState<'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD'>('LOGIN');
  const [loginAudience, setLoginAudience] = useState<'OWNER' | 'STAFF'>('OWNER');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [recoveryStep, setRecoveryStep] = useState<'EMAIL' | 'RESET'>('EMAIL');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    onDismissSessionNotice?.();
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError('Por favor, informe seu e-mail e senha de acesso.');
      return;
    }

    setIsSubmitting(true);
    try {
      try {
        const res = await ApiService.login(cleanEmail, cleanPass);
        if (res?.user) {
          StorageService.setCurrentUser(res.user as UserAccount);
          onQuickLogin(res.user as UserAccount);
          return;
        }
      } catch (apiErr: any) {
        const localUser = StorageService.login(cleanEmail, cleanPass);
        if (localUser) {
          onQuickLogin(localUser);
          return;
        }
        setError(apiErr?.message || 'E-mail ou senha incorretos.');
        return;
      }

      const localUser = StorageService.login(cleanEmail, cleanPass);
      if (localUser) {
        onQuickLogin(localUser);
      } else {
        setError('E-mail ou senha incorretos. Verifique suas credenciais.');
      }
    } catch (err: any) {
      setError(err?.message || 'Erro ao realizar login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanName || !cleanEmail || !cleanPass) {
      setError('Nome do responsável, e-mail e senha são obrigatórios.');
      return;
    }

    setIsSubmitting(true);
    try {
      try {
        await ApiService.register({
          name: cleanName,
          email: cleanEmail,
          password: cleanPass,
          phone: phone.trim() || undefined,
          role: 'ASSINANTE',
        });
      } catch (apiErr: any) {
        console.warn('Backend register sync fallback:', apiErr);
      }

      const user = StorageService.registerUser(cleanName, cleanEmail, cleanPass, phone);
      onQuickLogin(user);
    } catch (err: any) {
      setError(err?.message || 'Erro ao cadastrar estabelecimento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Por favor, informe o seu e-mail cadastrado.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await ApiService.requestPasswordReset(cleanEmail);
      setRecoveryCodeInput('');
      setRecoveryStep('RESET');
      setSuccessMessage(
        res.message || 'Se o e-mail estiver cadastrado, enviaremos um código de verificação.'
      );
    } catch (err: any) {
      setError(
        err?.message || 'Não foi possível solicitar a recuperação de senha. Tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanCode = recoveryCodeInput.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Informe o código de verificação de 6 dígitos enviado para o seu e-mail.');
      return;
    }
    if (newPassword.trim().length < 3) {
      setError('A nova senha deve ter no mínimo 3 caracteres.');
      return;
    }
    if (newPassword.trim() !== confirmNewPassword.trim()) {
      setError('A confirmação de senha não confere.');
      return;
    }

    setIsSubmitting(true);
    try {
      await ApiService.resetPassword(email.trim(), cleanCode, newPassword.trim());
      setPassword(newPassword.trim());
      setRecoveryStep('EMAIL');
      setRecoveryCodeInput('');
      setNewPassword('');
      setConfirmNewPassword('');
      setAuthView('LOGIN');
      setSuccessMessage('Senha redefinida com sucesso! Você já pode entrar com sua nova senha.');
    } catch (err: any) {
      setError(err?.message || 'Erro ao redefinir a senha.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-10 px-4">
      <div className="text-center space-y-3 mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" />
          <span>AgendaFlow Multi-Salão</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {authView === 'LOGIN'
            ? 'Acessar o Painel de Gestão'
            : authView === 'FORGOT_PASSWORD'
            ? 'Recuperar Senha de Acesso'
            : 'Cadastre seu Salão — 14 Dias Grátis'}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          {authView === 'LOGIN'
            ? 'Entre com sua conta para gerenciar atendimentos, grade de horários e faturamento.'
            : authView === 'FORGOT_PASSWORD'
            ? 'Informe o e-mail da sua conta para receber um código de validação e criar uma nova senha.'
            : 'Comece a usar sem custo por 14 dias de teste. Sem cartão de crédito necessário.'}
        </p>
      </div>

      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-lg">
        {sessionExpiredMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900 animate-in fade-in"
          >
            <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{sessionExpiredMessage}</span>
          </div>
        )}
        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800 animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}
        {successMessage && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 animate-in fade-in">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {authView === 'LOGIN' ? (
          <div>
            <div className="flex rounded-2xl bg-[#F1F5F9] p-1.5 border border-[#E2E8F0] mb-6">
              <button
                type="button"
                onClick={() => setLoginAudience('OWNER')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                  loginAudience === 'OWNER'
                    ? 'bg-white text-slate-900 shadow-2xs border border-[#E2E8F0]'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Store className="h-3.5 w-3.5 text-emerald-600" />
                <span>Proprietário / Salão</span>
              </button>

              <button
                type="button"
                onClick={() => setLoginAudience('STAFF')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                  loginAudience === 'STAFF'
                    ? 'bg-white text-slate-900 shadow-2xs border border-[#E2E8F0]'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Scissors className="h-3.5 w-3.5 text-blue-600" />
                <span>Profissional da Equipe</span>
              </button>
            </div>

            {loginAudience === 'STAFF' ? (
              <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 flex items-start gap-2.5">
                <Scissors className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Acesso Individual da Equipe:</span> Digite o e-mail cadastrado pelo seu salão. Você terá acesso exclusivo à sua própria agenda e agendamentos.
                </div>
              </div>
            ) : null}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  E-mail de Acesso
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      loginAudience === 'STAFF'
                        ? 'profissional@exemplo.com'
                        : 'admin@exemplo.com'
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Senha de Acesso
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccessMessage('');
                      setRecoveryStep('EMAIL');
                      setAuthView('FORGOT_PASSWORD');
                    }}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-600 hover:underline transition-colors cursor-pointer"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                <span>Entrar no Painel</span>
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-center">
              <p className="text-xs text-slate-500">
                Ainda não tem cadastro para o seu salão?
              </p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setSuccessMessage('');
                  setAuthView('REGISTER');
                }}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-600 transition-colors cursor-pointer"
              >
                <span>Cadastrar Salão (14 Dias de Teste Grátis)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : authView === 'FORGOT_PASSWORD' ? (
          <div>
            {recoveryStep === 'EMAIL' ? (
              <form onSubmit={handleRequestResetCode} className="space-y-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-3">
                  <KeyRound className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 leading-relaxed">
                    Digite o seu <strong className="text-slate-900">e-mail de acesso</strong> (Proprietário ou Profissional da Equipe) para gerarmos seu código de redefinição de senha.
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    E-mail Cadastrado
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="h-4 w-4" />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@exemplo.com"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Enviar Código de Recuperação</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-slate-600 leading-relaxed">
                  Digite o código de 6 dígitos enviado para o seu e-mail cadastrado (verifique também a caixa de spam). O código é de uso único e válido por 15 minutos.
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      Código de Verificação (6 dígitos)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccessMessage('');
                        setRecoveryCodeInput('');
                        setRecoveryStep('EMAIL');
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Solicitar novo código
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={recoveryCodeInput}
                    onChange={(e) => setRecoveryCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-center font-mono text-base tracking-widest text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nova Senha *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={3}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nova senha"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirmar Nova Senha *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={3}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repita a nova senha"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Salvar Nova Senha</span>
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-center">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setSuccessMessage('');
                  setRecoveryStep('EMAIL');
                  setAuthView('LOGIN');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Voltar para o Login</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold">
                14d
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">Teste Gratuito Automático de 14 Dias</p>
                <p className="text-[11px] text-emerald-800">
                  Acesso completo à esteira de triagem, grade e equipe. Sem cobrança antecipada.
                </p>
              </div>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Seu Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Responsável Demo"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome do seu Salão / Clínica / Barbearia
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Ex: Estúdio Exemplo"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp do Salão
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-0000"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Senha de Acesso *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={3}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 3 caracteres"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  E-mail do Responsável *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@exemplo.com"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                <span>Criar Conta & Iniciar 14 Dias Grátis</span>
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#E2E8F0] text-center">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setAuthView('LOGIN');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <span>Já possui cadastro? Fazer Login</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={onGoToPublicBooking}
          className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
        >
          Quer agendar um horário como cliente? Ver página de agendamento online →
        </button>
      </div>
    </div>
  );
};
