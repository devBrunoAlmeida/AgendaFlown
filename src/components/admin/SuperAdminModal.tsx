import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  Sliders,
  Clock,
  Tag,
  Users,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  DollarSign,
  Rocket,
  Store,
  RefreshCw,
  Key,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import {
  PlatformSettings,
  DiscountVoucher,
  SubscriptionPlanPricing,
  UserAccount,
} from '../../types';
import { StorageService } from '../../lib/storage';
import {
  ApiService,
  clearStoredStepUpSession,
  getStoredStepUpToken,
} from '../../lib/api';
import {
  STEP_UP_EXPIRED_EVENT,
  SessionExpiredEventDetail,
  isTokenExpired,
} from '../../lib/auth';

interface SuperAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onSettingsUpdated?: (settings: PlatformSettings) => void;
}

export const SuperAdminModal: React.FC<SuperAdminModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSettingsUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'PRICING' | 'TRIAL' | 'VOUCHERS' | 'SUBSCRIBERS' | 'MASTER_ACCOUNT'>('MASTER_ACCOUNT');
  const [settings, setSettings] = useState<PlatformSettings>(() => StorageService.getPlatformSettings());
  const [vouchers, setVouchers] = useState<DiscountVoucher[]>(() => StorageService.getVouchers());
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [isLoadingSubscribers, setIsLoadingSubscribers] = useState(false);

  const creatorAccount = StorageService.getAccounts().find(
    (a) =>
      a.role === 'SUPER_ADMIN' ||
      a.email.toLowerCase() === (settings.creatorEmail || 'admin@exemplo.com').toLowerCase()
  );
  const [isVaultUnlocked, setIsVaultUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('agendaflow_super_admin_vault_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [vaultPasswordInput, setVaultPasswordInput] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [isVerifyingVault, setIsVerifyingVault] = useState(false);

  const [currentMasterPassword, setCurrentMasterPassword] = useState('');
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');

  const [pricingForm, setPricingForm] = useState<SubscriptionPlanPricing>(settings.pricing);
  const [billingCycleDays, setBillingCycleDays] = useState(settings.billingCycleDays || 30);

  const [trialEnabled, setTrialEnabled] = useState(settings.trialEnabled);
  const [trialPeriodDays, setTrialPeriodDays] = useState(settings.trialPeriodDays || 14);

  const [isCreatingVoucher, setIsCreatingVoucher] = useState(false);
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discountValue: 20,
    maxUses: 50,
    validUntil: '2026-12-31',
    isActive: true,
  });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    const handleStepUpExpired = (event: Event) => {
      const detail = (event as CustomEvent<SessionExpiredEventDetail>).detail;
      clearStoredStepUpSession(false);
      setIsVaultUnlocked(false);
      setVaultPasswordInput('');
      setVaultError(
        detail?.reason || 'Sessão do Cofre Master expirada. Confirme sua senha Master novamente.'
      );
    };

    window.addEventListener(STEP_UP_EXPIRED_EVENT, handleStepUpExpired);
    return () => {
      window.removeEventListener(STEP_UP_EXPIRED_EVENT, handleStepUpExpired);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setVaultPasswordInput('');
      setVaultError('');
      setCurrentMasterPassword('');
      setNewMasterPassword('');
      setConfirmMasterPassword('');
      return;
    }

    const storedStepUpToken = getStoredStepUpToken();
    if (isVaultUnlocked && storedStepUpToken && isTokenExpired(storedStepUpToken)) {
      clearStoredStepUpSession(false);
      setIsVaultUnlocked(false);
      setVaultError('Sessão do Cofre Master expirada. Confirme sua senha Master novamente.');
      return;
    }

    if (isOpen && isVaultUnlocked) {
      ApiService.getPlatformSettings()
        .then((res) => {
          if (res && res.pricing) {
            setSettings(res);
            setPricingForm(res.pricing);
            setBillingCycleDays(res.billingCycleDays || 30);
            setTrialEnabled(Boolean(res.trialEnabled));
            setTrialPeriodDays(res.trialPeriodDays || 14);
          }
        })
        .catch(() => {});

      ApiService.getVouchers()
        .then((res) => {
          if (Array.isArray(res)) {
            setVouchers(res);
          }
        })
        .catch(() => {});

      loadSubscribers();
    }
  }, [isOpen, isVaultUnlocked]);

  const loadSubscribers = () => {
    setIsLoadingSubscribers(true);
    ApiService.getSubscribers()
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) {
          setSubscribers(res);
        } else {
          const localSalons = StorageService.getAllSalons();
          const localAccounts = StorageService.getAccounts();
          const localProfs = StorageService.getAllProfessionals();
          const localSub = StorageService.getSubscription();

          const list = localSalons.map((s) => {
            const owner = localAccounts.find((a) => a.id === s.ownerUserId || a.email === s.email);
            const profs = localProfs.filter((p) => p.salonId === s.id);
            return {
              salonId: s.id,
              businessName: s.businessName,
              businessType: s.businessType,
              city: s.city,
              ownerName: owner?.name || s.name,
              ownerEmail: owner?.email || s.email,
              ownerPhone: owner?.phone || s.phone,
              professionalsCount: Math.max(1, profs.length),
              status: localSub.status,
              trialEndsAt: localSub.trialEndsAt,
              renewsAt: localSub.renewsAt,
            };
          });
          setSubscribers(list);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingSubscribers(false));
  };

  if (!isOpen) return null;

  const isCreatorAuthorized = Boolean(
    currentUser && currentUser.role === 'SUPER_ADMIN'
  );

  if (!isCreatorAuthorized) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center space-y-4 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 border border-rose-200 text-rose-600">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Acesso Restrito ao Criador</h3>
          <p className="text-xs text-slate-500">
            Esta área é exclusiva para a conta Master da plataforma AgendaFlow.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#F1F5F9] hover:bg-slate-200 py-2.5 text-xs font-bold text-slate-800 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setVaultError('');
    if (!vaultPasswordInput.trim()) {
      setVaultError('Digite sua senha Master para desbloquear o painel.');
      return;
    }

    setIsVerifyingVault(true);
    try {
      await ApiService.verifySuperAdminPassword(currentUser!.email, vaultPasswordInput.trim());
      try {
        sessionStorage.setItem('agendaflow_super_admin_vault_unlocked', 'true');
        sessionStorage.setItem('agendaflow_super_admin_modal_open', 'true');
      } catch {
        // ignore
      }
      setVaultPasswordInput('');
      setCurrentMasterPassword('');
      setNewMasterPassword('');
      setConfirmMasterPassword('');
      setIsVaultUnlocked(true);
    } catch (err: any) {
      setVaultError(err?.message || 'Senha Master incorreta. Acesso negado.');
    } finally {
      setIsVerifyingVault(false);
    }
  };

  const handleLockVault = () => {
    clearStoredStepUpSession(false);
    setIsVaultUnlocked(false);
    setVaultPasswordInput('');
    setVaultError('');
  };

  if (!isVaultUnlocked) {
    return (
      <div
        id="super-admin-vault-overlay"
        onClick={(e) => e.stopPropagation()}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        >
          <div className="relative bg-[#F8FAFC] p-6 border-b border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">Cofre Master Admin</h2>
                  <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                    Step-Up Auth
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirme sua senha Master para acessar configurações globais do SaaS.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleUnlockVault} className="p-6 space-y-4">
            {vaultError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{vaultError}</span>
              </div>
            )}

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-slate-600 flex items-center justify-between">
              <span>Conta Master Autenticada:</span>
              <span className="font-mono font-bold text-amber-800">{currentUser?.email}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Senha do Super Usuário *
              </label>
              <div className="relative">
                <Key className="absolute left-3.5 top-3 h-4 w-4 text-amber-600" />
                <input
                  type="password"
                  required
                  autoFocus
                  autoComplete="new-password"
                  value={vaultPasswordInput}
                  onChange={(e) => setVaultPasswordInput(e.target.value)}
                  placeholder="Digite sua senha atual para desbloquear"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] py-2.5 text-xs font-semibold text-slate-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isVerifyingVault}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 py-2.5 text-xs font-extrabold text-white shadow-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                <Shield className="h-4 w-4" />
                <span>{isVerifyingVault ? 'Verificando...' : 'Desbloquear Cofre'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: PlatformSettings = {
      ...settings,
      pricing: { ...pricingForm },
      billingCycleDays: Number(billingCycleDays),
    };

    try {
      await ApiService.updatePlatformSettings({
        pricing: pricingForm,
        billingCycleDays: Number(billingCycleDays),
      });
      StorageService.savePlatformSettings(updated);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      showFeedback('success', 'Planos e valores de assinatura atualizados com sucesso!');
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao salvar valores.');
    }
  };

  const handleSaveTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: PlatformSettings = {
      ...settings,
      trialEnabled,
      trialPeriodDays: Number(trialPeriodDays),
    };

    try {
      await ApiService.updatePlatformSettings({
        trialEnabled,
        trialPeriodDays: Number(trialPeriodDays),
      });
      StorageService.savePlatformSettings(updated);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      showFeedback(
        'success',
        `Período de teste configurado: ${trialEnabled ? `${trialPeriodDays} dias grátis para novos salões` : 'Desativado'}.`
      );
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao atualizar regras de teste grátis.');
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherForm.code.trim()) {
      showFeedback('error', 'Digite um código válido para o cupom.');
      return;
    }

    try {
      const created = await ApiService.createVoucher(voucherForm);
      setVouchers((prev) => [created, ...prev]);
      setIsCreatingVoucher(false);
      setVoucherForm({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: 20,
        maxUses: 50,
        validUntil: '2026-12-31',
        isActive: true,
      });
      showFeedback('success', `Cupom promocional "${created.code}" ativado com sucesso!`);
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao criar cupom.');
    }
  };

  const handleToggleVoucher = async (v: DiscountVoucher) => {
    try {
      const updated = await ApiService.updateVoucher(v.id, { isActive: !v.isActive });
      setVouchers((prev) => prev.map((item) => (item.id === v.id ? updated : item)));
      showFeedback(
        'success',
        `Cupom "${v.code}" ${updated.isActive ? 'ativado' : 'pausado'}!`
      );
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao alterar status do cupom.');
    }
  };

  const handleDeleteVoucher = async (v: DiscountVoucher) => {
    if (!window.confirm(`Deseja realmente excluir o cupom "${v.code}"?`)) return;
    try {
      await ApiService.deleteVoucher(v.id);
      setVouchers((prev) => prev.filter((item) => item.id !== v.id));
      showFeedback('success', `Cupom "${v.code}" excluído.`);
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao excluir cupom.');
    }
  };

  const handleExtendTrial = async (salonId: string, days: number) => {
    try {
      await ApiService.extendSubscriberTrial(salonId, days);
      loadSubscribers();
      showFeedback('success', `Concedidos +${days} dias de teste gratuito para o salão!`);
    } catch (err: any) {
      showFeedback('error', err.message || 'Erro ao estender teste gratuito.');
    }
  };

  const handleSaveMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMasterPassword.trim()) {
      showFeedback('error', 'Informe a senha atual do Super Usuário.');
      return;
    }
    if (newMasterPassword.trim().length < 4) {
      showFeedback('error', 'A nova senha Master deve ter no mínimo 4 caracteres.');
      return;
    }
    if (newMasterPassword.trim() !== confirmMasterPassword.trim()) {
      showFeedback('error', 'A confirmação da nova senha não confere.');
      return;
    }

    const creatorEmail =
      currentUser?.email || creatorAccount?.email || settings.creatorEmail || 'admin@exemplo.com';
    try {
      await ApiService.changePassword(
        creatorEmail,
        currentMasterPassword.trim(),
        newMasterPassword.trim()
      );
      setCurrentMasterPassword(newMasterPassword.trim());
      setNewMasterPassword('');
      setConfirmMasterPassword('');
      showFeedback(
        'success',
        `Senha do Super Usuário (${creatorEmail}) criptografada com Bcrypt e atualizada com sucesso!`
      );
    } catch (err: any) {
      showFeedback('error', err?.message || 'Não foi possível atualizar a senha Master.');
    }
  };

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <div
      id="super-admin-modal-overlay"
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
    >
      <div
        id="super-admin-modal-card"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="relative bg-[#F8FAFC] p-6 border-b border-[#E2E8F0]">
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleLockVault}
              title="Trancar Cofre Master Admin nesta sessão"
              className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Trancar Cofre</span>
            </button>
            <button
              id="close-super-admin-modal-btn"
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
              <Shield className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  Painel do Criador da Plataforma
                </h2>
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                  Master Admin
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Exclusivo para você ({currentUser?.email || 'Criador do SaaS'}). Aqui você define planos, preços, regras de teste grátis e vouchers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-5">
            <button
              onClick={() => setActiveTab('MASTER_ACCOUNT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'MASTER_ACCOUNT'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              <Rocket className="h-3.5 w-3.5" />
              Super Usuário & Deploy
            </button>
            <button
              onClick={() => setActiveTab('PRICING')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'PRICING'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              <DollarSign className="h-3.5 w-3.5" />
              Planos & Cobrança
            </button>
            <button
              onClick={() => setActiveTab('TRIAL')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'TRIAL'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Teste Grátis (Trial)
            </button>
            <button
              onClick={() => setActiveTab('VOUCHERS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'VOUCHERS'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              Vouchers & Descontos ({vouchers.length})
            </button>
            <button
              onClick={() => setActiveTab('SUBSCRIBERS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'SUBSCRIBERS'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Assinantes do Sistema ({subscribers.length})
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border animate-in fade-in duration-150 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="p-6 max-h-[72vh] overflow-y-auto space-y-6 tabular-nums">
          {activeTab === 'MASTER_ACCOUNT' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 font-extrabold text-base border border-amber-300">
                      SA
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {currentUser?.name || creatorAccount?.name || 'Administrador Demo'}
                        </h3>
                        <span className="rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                          SUPER_ADMIN
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Proprietário & Criador Geral da Plataforma AgendaFlown
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      Status Ativo & Ilimitado
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
                  <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        E-mail do Super Usuário (Login Master)
                      </label>
                      <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                        <span className="text-xs font-mono font-bold text-slate-900 select-all truncate">
                          {currentUser?.email || creatorAccount?.email || settings.creatorEmail || 'admin@exemplo.com'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              currentUser?.email ||
                                creatorAccount?.email ||
                                settings.creatorEmail ||
                                'admin@exemplo.com'
                            );
                            showFeedback('success', 'E-mail copiado!');
                          }}
                          className="p-1 rounded text-slate-400 hover:text-slate-900 shrink-0 cursor-pointer"
                          title="Copiar e-mail"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Este e-mail está configurado como Master no código (<code className="text-amber-700 font-mono font-bold">SUPER_ADMIN_EMAIL</code>).
                    </p>
                  </div>

                  <form
                    onSubmit={handleSaveMasterPassword}
                    autoComplete="off"
                    className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Alterar Senha Master (Hash Bcrypt)
                      </label>
                      <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                        <Lock className="h-3 w-3" /> Protegida
                      </span>
                    </div>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={currentMasterPassword}
                      onChange={(e) => setCurrentMasterPassword(e.target.value)}
                      placeholder="Digite a Senha Master atual"
                      className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="password"
                        required
                        minLength={4}
                        autoComplete="new-password"
                        value={newMasterPassword}
                        onChange={(e) => setNewMasterPassword(e.target.value)}
                        placeholder="Nova senha (mín. 4 caracteres)"
                        className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        minLength={4}
                        autoComplete="new-password"
                        value={confirmMasterPassword}
                        onChange={(e) => setConfirmMasterPassword(e.target.value)}
                        placeholder="Confirmar nova senha"
                        className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-amber-500 hover:bg-amber-600 px-3.5 py-2.5 text-xs font-bold text-white transition-colors shadow-xs cursor-pointer"
                    >
                      Atualizar Senha Master com Segurança
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'PRICING' && (
            <form onSubmit={handleSavePricing} className="space-y-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-amber-600" />
                  Tabela Oficial de Preços da Plataforma
                </h3>
                <p className="text-xs text-slate-500">
                  Como criador do sistema, esses são os valores que serão cobrados automaticamente de qualquer salão que assinar o AgendaFlow.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço Base da Assinatura Mensal (R$)
                  </label>
                  <div className="relative mt-2">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      min="0"
                      value={pricingForm.basePrice}
                      onChange={(e) =>
                        setPricingForm({ ...pricingForm, basePrice: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ciclo de Cobrança (Dias)
                  </label>
                  <div className="relative mt-2">
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={billingCycleDays}
                      onChange={(e) => setBillingCycleDays(parseInt(e.target.value) || 30)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 px-3 text-sm text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço por Filial Adicional (R$)
                  </label>
                  <div className="relative mt-2">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      min="0"
                      value={pricingForm.extraSalonPrice}
                      onChange={(e) =>
                        setPricingForm({
                          ...pricingForm,
                          extraSalonPrice: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço por Profissional Adicional (R$)
                  </label>
                  <div className="relative mt-2">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      min="0"
                      value={pricingForm.extraProfessionalPrice}
                      onChange={(e) =>
                        setPricingForm({
                          ...pricingForm,
                          extraProfessionalPrice: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between">
                <div className="text-xs text-slate-700">
                  <span className="font-bold text-slate-900 block">Exemplo de cálculo real:</span>
                  Um salão com 3 filiais e 5 profissionais pagará{' '}
                  <span className="text-amber-800 font-extrabold">
                    {formatBRL(
                      pricingForm.basePrice +
                        Math.max(0, 3 - pricingForm.includedSalons) * pricingForm.extraSalonPrice +
                        Math.max(0, 5 - pricingForm.includedProfessionals) * pricingForm.extraProfessionalPrice
                    )}
                  </span>
                  /mês.
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 hover:bg-amber-600 px-5 py-2.5 text-xs font-bold text-white transition-all shadow-xs shrink-0 cursor-pointer"
                >
                  Salvar Regras de Preço
                </button>
              </div>
            </form>
          )}

          {activeTab === 'TRIAL' && (
            <form onSubmit={handleSaveTrial} className="space-y-6">
              <div className="flex items-center justify-between p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Oferecer Teste Grátis no Cadastro</h4>
                  <p className="text-[11px] text-slate-500">
                    Quando ativo, todo novo salão inicia com status "TESTE_GRATIS" com acesso irrestrito.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrialEnabled(!trialEnabled)}
                  className="text-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {trialEnabled ? (
                    <ToggleRight className="h-8 w-8 text-amber-500" />
                  ) : (
                    <ToggleLeft className="h-8 w-8 text-slate-400" />
                  )}
                </button>
              </div>

              <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Duração do Teste Gratuito (Dias)
                </label>
                <div className="flex gap-2">
                  {[7, 14, 30, 45].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setTrialPeriodDays(d)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        trialPeriodDays === d
                          ? 'bg-amber-100 border-amber-400 text-amber-800'
                          : 'border-[#E2E8F0] bg-white text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {d} dias
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={trialPeriodDays}
                    onChange={(e) => setTrialPeriodDays(parseInt(e.target.value) || 14)}
                    className="w-24 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-xs text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 hover:bg-amber-600 px-5 py-2.5 text-xs font-bold text-white transition-all shadow-xs cursor-pointer"
                >
                  Salvar Regras de Teste Grátis
                </button>
              </div>
            </form>
          )}

          {activeTab === 'VOUCHERS' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Tag className="h-4 w-4 text-amber-600" />
                    Vouchers & Cupons de Desconto Promocionais
                  </h3>
                  <p className="text-xs text-slate-500">
                    Crie códigos promocionais para campanhas ou lançamentos de salões parceiros.
                  </p>
                </div>
                <button
                  onClick={() => setIsCreatingVoucher(!isCreatingVoucher)}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 py-2 text-xs font-bold text-white transition-all cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  {isCreatingVoucher ? 'Cancelar' : 'Criar Novo Cupom'}
                </button>
              </div>

              {isCreatingVoucher && (
                <form
                  onSubmit={handleCreateVoucher}
                  className="rounded-xl border border-amber-300 bg-amber-50/40 p-4 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Código do Cupom
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: PROMO30"
                        value={voucherForm.code}
                        onChange={(e) =>
                          setVoucherForm({ ...voucherForm, code: e.target.value.toUpperCase() })
                        }
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-slate-900 uppercase font-bold focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Valor do Desconto (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={100}
                        value={voucherForm.discountValue}
                        onChange={(e) =>
                          setVoucherForm({
                            ...voucherForm,
                            discountValue: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-slate-900 font-bold focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-500 hover:bg-amber-600 px-4 py-1.5 text-xs font-bold text-white transition-all cursor-pointer"
                    >
                      Salvar Cupom
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500 font-bold">
                    <tr>
                      <th className="p-3">Código</th>
                      <th className="p-3">Desconto</th>
                      <th className="p-3">Utilizações</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-slate-700">
                    {vouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="p-3">
                          <span className="font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            {v.code}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {v.discountType === 'PERCENTAGE'
                            ? `${v.discountValue}% OFF`
                            : `R$ ${v.discountValue.toFixed(2)} OFF`}
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-slate-900">{v.usedCount}</span>
                          {v.maxUses && <span className="text-slate-500"> / {v.maxUses}</span>}
                        </td>
                        <td className="p-3">
                          {v.isActive ? (
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Ativo
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-bold text-slate-500">
                              Pausado
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleToggleVoucher(v)}
                              className="p-1 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              {v.isActive ? (
                                <ToggleRight className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <ToggleLeft className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              onClick={() => handleDeleteVoucher(v)}
                              className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'SUBSCRIBERS' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Store className="h-4 w-4 text-amber-600" />
                    Salões e Assinantes Cadastrados
                  </h3>
                </div>
                <button
                  onClick={loadSubscribers}
                  className="flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingSubscribers ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500 font-bold">
                    <tr>
                      <th className="p-3">Salão & Cidade</th>
                      <th className="p-3">Proprietário</th>
                      <th className="p-3">Equipe</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-slate-700">
                    {subscribers.map((sub, idx) => (
                      <tr key={sub.salonId || idx} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="p-3">
                          <span className="font-bold text-slate-900 block">{sub.businessName}</span>
                          <span className="text-[11px] text-slate-500">
                            {sub.businessType} • {sub.city}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="text-slate-900 font-bold block">{sub.ownerName}</span>
                          <span className="text-[11px] text-slate-500 block">{sub.ownerEmail}</span>
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {sub.professionalsCount} prof.
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            {sub.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleExtendTrial(sub.salonId, 7)}
                              className="px-2 py-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[10px] font-bold text-amber-800 transition-colors cursor-pointer"
                            >
                              +7d Trial
                            </button>
                            <button
                              onClick={() => handleExtendTrial(sub.salonId, 14)}
                              className="px-2 py-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[10px] font-bold text-amber-800 transition-colors cursor-pointer"
                            >
                              +14d Trial
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
