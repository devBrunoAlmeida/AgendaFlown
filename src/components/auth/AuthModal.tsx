import React, { useState } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Phone,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { UserAccount } from '../../types';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onLoginSuccess: (user: UserAccount) => void;
  onLogout: () => void;
  initialMode?: 'LOGIN' | 'REGISTER';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLoginSuccess,
  onLogout,
  initialMode = 'LOGIN',
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD' | 'LOGGED_IN'>(
    currentUser ? 'LOGGED_IN' : initialMode
  );

  React.useEffect(() => {
    if (currentUser) {
      setMode('LOGGED_IN');
    } else if (initialMode) {
      setMode(initialMode);
    }
  }, [currentUser, initialMode, isOpen]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [recoveryStep, setRecoveryStep] = useState<'EMAIL' | 'RESET'>('EMAIL');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError('Por favor, informe seu e-mail e senha.');
      return;
    }

    try {
      const res = await ApiService.login(cleanEmail, cleanPass);
      if (res?.user) {
        StorageService.setCurrentUser(res.user as UserAccount);
        onLoginSuccess(res.user as UserAccount);
        onClose();
        return;
      }
    } catch (apiErr: any) {
      const localUser = StorageService.login(cleanEmail, cleanPass);
      if (localUser) {
        onLoginSuccess(localUser);
        onClose();
        return;
      }
      setError(apiErr?.message || 'E-mail ou senha incorretos.');
      return;
    }

    const user = StorageService.login(cleanEmail, cleanPass);
    if (user) {
      onLoginSuccess(user);
      onClose();
    } else {
      setError('E-mail ou senha incorretos. Verifique suas credenciais.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanName || !cleanEmail || !cleanPass) {
      setError('Nome, e-mail e senha são obrigatórios.');
      return;
    }
    try {
      try {
        await ApiService.register({
          name: cleanName,
          email: cleanEmail,
          password: cleanPass,
          phone: phone.trim() || undefined,
          role: 'ASSINANTE',
        });
      } catch (e: any) {
        console.warn('Backend register sync fallback:', e);
      }
      const user = StorageService.registerUser(cleanName, cleanEmail, cleanPass, phone);
      setSuccessMsg('Conta criada com sucesso! Você já pode acessar a plataforma.');
      setTimeout(() => {
        onLoginSuccess(user);
        onClose();
      }, 600);
    } catch (err: any) {
      setError(err?.message || 'Erro ao criar conta.');
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Por favor, informe o seu e-mail cadastrado.');
      return;
    }

    setIsRecovering(true);
    try {
      const res = await ApiService.requestPasswordReset(cleanEmail);
      setRecoveryCodeInput('');
      setRecoveryStep('RESET');
      setSuccessMsg(
        res.message || 'Se o e-mail estiver cadastrado, enviaremos um código de verificação.'
      );
    } catch (err: any) {
      setError(
        err?.message || 'Não foi possível solicitar a recuperação de senha. Tente novamente.'
      );
    } finally {
      setIsRecovering(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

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

    setIsRecovering(true);
    try {
      await ApiService.resetPassword(email.trim(), cleanCode, newPassword.trim());
      setPassword(newPassword.trim());
      setRecoveryStep('EMAIL');
      setRecoveryCodeInput('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('LOGIN');
      setSuccessMsg('Senha redefinida com sucesso! Entre com sua nova senha.');
    } catch (err: any) {
      setError(err?.message || 'Erro ao redefinir a senha.');
    } finally {
      setIsRecovering(false);
    }
  };

  return (
    <div
      id="auth-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        id="auth-modal-card"
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="relative bg-[#F8FAFC] p-6 border-b border-[#E2E8F0]">
          <button
            id="close-auth-modal-btn"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {currentUser && mode === 'LOGGED_IN'
                  ? 'Minha Conta de Assinante'
                  : mode === 'REGISTER'
                  ? 'Cadastrar Nova Conta'
                  : mode === 'FORGOT_PASSWORD'
                  ? 'Recuperar Senha'
                  : 'Acessar AgendaFlow'}
              </h2>
              <p className="text-xs text-slate-500">
                {currentUser && mode === 'LOGGED_IN'
                  ? 'Gerencie sua assinatura, salões e dados de acesso'
                  : 'Sistema SaaS com controle por salão e equipe'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {currentUser && mode === 'LOGGED_IN' ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <img
                  src={
                    currentUser.avatarUrl ||
                    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
                      currentUser.name
                    )}`
                  }
                  alt={currentUser.name}
                  className="h-12 w-12 rounded-full object-cover border border-emerald-300"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm truncate">
                      {currentUser.name}
                    </span>
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {currentUser.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Status da Conta:</span>
                  <span className="font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Assinatura Ativa
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Cobrança por Salão:</span>
                  <span className="font-bold text-slate-900">Habilitada</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Cobrança por Equipe:</span>
                  <span className="font-bold text-slate-900">Habilitada</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  id="switch-account-btn"
                  onClick={() => setMode('LOGIN')}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] py-2.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  Entrar com Outro Usuário
                </button>
                <button
                  id="logout-btn"
                  onClick={() => {
                    onLogout();
                    setMode('LOGIN');
                  }}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 py-2.5 text-xs font-bold text-rose-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" /> Desconectar Sessão
                </button>
              </div>
            </div>
          ) : mode === 'LOGIN' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                  {successMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  E-mail de Acesso
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@exemplo.com"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccessMsg('');
                      setRecoveryStep('EMAIL');
                      setMode('FORGOT_PASSWORD');
                    }}
                    className="text-xs font-bold text-emerald-700 hover:underline transition-colors cursor-pointer"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password-input"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                id="submit-login-btn"
                type="submit"
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Entrar na Plataforma</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">Não tem uma conta assinante? </span>
                <button
                  type="button"
                  id="go-to-register-btn"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setMode('REGISTER');
                  }}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Criar assinatura
                </button>
              </div>
            </form>
          ) : mode === 'FORGOT_PASSWORD' ? (
            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                  {successMsg}
                </div>
              )}

              {recoveryStep === 'EMAIL' ? (
                <form onSubmit={handleRequestResetCode} className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-slate-700">
                    Informe o e-mail cadastrado na plataforma para gerarmos seu código de redefinição de senha.
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      E-mail Cadastrado
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="usuario@exemplo.com"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isRecovering}
                    className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>{isRecovering ? 'Enviando...' : 'Enviar Código de Recuperação'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-slate-600 leading-relaxed">
                    Informe o código de 6 dígitos enviado para o seu e-mail cadastrado (verifique também a caixa de spam). O código é de uso único e expira em 15 minutos.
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
                          setSuccessMsg('');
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
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-center font-mono text-base tracking-widest text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nova Senha
                    </label>
                    <input
                      type="password"
                      required
                      minLength={3}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nova senha (mínimo 3 caracteres)"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirmar Nova Senha
                    </label>
                    <input
                      type="password"
                      required
                      minLength={3}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repita a nova senha"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isRecovering}
                    className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{isRecovering ? 'Validando...' : 'Salvar Nova Senha'}</span>
                  </button>
                </form>
              )}

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setRecoveryStep('EMAIL');
                    setMode('LOGIN');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar para o login</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2.5 text-xs text-emerald-800">
                <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">14 Dias de Teste Grátis:</span> Sua conta começa imediatamente com acesso total liberado, sem compromisso.
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                  {successMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nome Completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="register-name-input"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome ou do salão"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  E-mail Principal
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="register-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@exemplo.com"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  WhatsApp / Celular
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="register-phone-input"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="11999990000"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Definir Senha
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="register-password-input"
                    type="password"
                    required
                    minLength={3}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Crie uma senha (mínimo 3 caracteres)"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                id="submit-register-btn"
                type="submit"
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Criar Assinatura & Acessar</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">Já possui uma assinatura? </span>
                <button
                  type="button"
                  id="go-to-login-btn"
                  onClick={() => {
                    setError('');
                    setMode('LOGIN');
                  }}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Fazer login
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
