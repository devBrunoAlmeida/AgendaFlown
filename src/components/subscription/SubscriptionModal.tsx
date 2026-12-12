import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Building2,
  Users,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  Receipt,
  Layers,
  Sliders,
  Save,
  Tag,
  Shield,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { SubscriptionDetails, SubscriptionPlanPricing, UserAccount } from '../../types';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  salonsCount: number;
  professionalsCount: number;
  subscription: SubscriptionDetails;
  onUpdateSubscription: (sub: SubscriptionDetails) => void;
  onOpenSalonModal: () => void;
  onOpenTeamModal: () => void;
  user?: UserAccount | null;
  onOpenSuperAdmin?: () => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  salonsCount,
  professionalsCount,
  subscription,
  onUpdateSubscription,
  onOpenSalonModal,
  onOpenTeamModal,
  user,
  onOpenSuperAdmin,
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'RATES_CONFIG' | 'INVOICES'>('OVERVIEW');
  const [isEditingRates, setIsEditingRates] = useState(false);
  const [pricingForm, setPricingForm] = useState<SubscriptionPlanPricing>({
    basePrice: subscription.pricing.basePrice,
    includedSalons: subscription.pricing.includedSalons,
    includedProfessionals: subscription.pricing.includedProfessionals,
    extraSalonPrice: subscription.pricing.extraSalonPrice,
    extraProfessionalPrice: subscription.pricing.extraProfessionalPrice,
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [isApplyingVoucher, setIsApplyingVoucher] = useState(false);
  const [voucherFeedback, setVoucherFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const costBreakdown = StorageService.calculateSaaSCost(
    salonsCount,
    professionalsCount,
    subscription.pricing
  );

  const discountAmount = subscription.discountAmount || 0;
  const finalMonthlyTotal = Math.max(0, Number((costBreakdown.totalMonthly - discountAmount).toFixed(2)));

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const isCreator = user?.role === 'SUPER_ADMIN';

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSub = {
      ...subscription,
      pricing: { ...pricingForm },
    };
    StorageService.saveSubscription(updatedSub);
    onUpdateSubscription(updatedSub);
    setIsEditingRates(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleApplyVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCodeInput.trim()) return;

    setIsApplyingVoucher(true);
    try {
      const result = await ApiService.validateVoucher(voucherCodeInput, costBreakdown.totalMonthly);
      if (result.valid) {
        const updatedSub: SubscriptionDetails = {
          ...subscription,
          appliedVoucherCode: voucherCodeInput.trim().toUpperCase(),
          discountAmount: result.discountAmount,
        };
        StorageService.saveSubscription(updatedSub);
        onUpdateSubscription(updatedSub);
        setVoucherFeedback({ type: 'success', message: result.message });
        setVoucherCodeInput('');
      } else {
        setVoucherFeedback({ type: 'error', message: result.message });
      }
    } catch (err: any) {
      setVoucherFeedback({ type: 'error', message: err.message || 'Erro ao validar cupom.' });
    } finally {
      setIsApplyingVoucher(false);
    }
  };

  const handleRemoveVoucher = () => {
    const updatedSub: SubscriptionDetails = {
      ...subscription,
      appliedVoucherCode: undefined,
      discountAmount: 0,
    };
    StorageService.saveSubscription(updatedSub);
    onUpdateSubscription(updatedSub);
    setVoucherFeedback({ type: 'success', message: 'Cupom removido.' });
  };

  return (
    <div
      id="subscription-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        id="subscription-modal-card"
        className="w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="relative bg-[#F8FAFC] p-6 border-b border-[#E2E8F0]">
          <button
            id="close-subscription-modal-btn"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">Minha Assinatura & Custos SaaS</h2>
                {subscription.status === 'TESTE_GRATIS' ? (
                  <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Teste Gratuito
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {subscription.status}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Cobrança transparente proporcional aos seus salões e integrantes de equipe
              </p>
            </div>
          </div>

          {isCreator && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-amber-800 font-medium">
                <Shield className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Você é o <strong>Criador do Projeto</strong>. Somente você define os valores, teste grátis e cupons.</span>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenSuperAdmin?.();
                }}
                className="rounded-lg bg-amber-500 hover:bg-amber-600 px-3 py-1 text-xs font-bold text-white transition-all shrink-0 ml-3 cursor-pointer"
              >
                Abrir Painel do Criador
              </button>
            </div>
          )}

          <div className="flex gap-2 mt-5">
            <button
              id="sub-tab-overview"
              onClick={() => setActiveTab('OVERVIEW')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'OVERVIEW'
                  ? 'bg-white border border-[#E2E8F0] text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              Resumo & Fatura Atual
            </button>

            {isCreator && (
              <button
                id="sub-tab-rates"
                onClick={() => setActiveTab('RATES_CONFIG')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'RATES_CONFIG'
                    ? 'bg-white border border-[#E2E8F0] text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-[#F1F5F9]'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 text-amber-600" />
                Configurar Preços (Criador)
              </button>
            )}

            <button
              id="sub-tab-invoices"
              onClick={() => setActiveTab('INVOICES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'INVOICES'
                  ? 'bg-white border border-[#E2E8F0] text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-[#F1F5F9]'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Histórico de Faturas
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 tabular-nums">
          {savedSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              Configurações de precificação atualizadas com sucesso!
            </div>
          )}

          {activeTab === 'OVERVIEW' ? (
            <>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 relative overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-1">
                      Fatura Mensal Estimada
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900">
                        {formatBRL(finalMonthlyTotal)}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">/mês</span>
                      {discountAmount > 0 && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatBRL(costBreakdown.totalMonthly)}
                        </span>
                      )}
                    </div>

                    {subscription.status === 'TESTE_GRATIS' ? (
                      <p className="text-xs text-amber-800 font-semibold mt-1 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        Período de teste gratuito até{' '}
                        <span className="text-slate-900 font-bold">{subscription.trialEndsAt || '30 dias'}</span>.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-600 mt-1">
                        Próxima renovação em{' '}
                        <span className="text-slate-900 font-bold">{subscription.renewsAt}</span> •
                        Pagamento via <span className="text-slate-900 font-bold">{subscription.paymentMethod}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2 w-full sm:w-auto">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                      {subscription.tierName}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center justify-between">
                  <span>Detalhamento dos Custos Atuais</span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    Calculado em tempo real
                  </span>
                </h3>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] bg-white">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <Layers className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">Assinatura Base</div>
                        <div className="text-[11px] text-slate-500">
                          Inclui 1 salão matriz + 1 profissional na equipe
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900">
                        {formatBRL(costBreakdown.basePrice)}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-bold">Incluso</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] bg-white">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">Salões Cadastrados</span>
                          <span className="rounded bg-[#F1F5F9] border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {salonsCount} {salonsCount === 1 ? 'salão' : 'salões'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {costBreakdown.extraSalonsCount > 0
                            ? `1 incluso + ${costBreakdown.extraSalonsCount} adicionais (${formatBRL(
                                costBreakdown.extraSalonRate
                              )} cada)`
                            : 'Nenhum salão adicional contratado'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900">
                        {costBreakdown.extraSalonsCost > 0
                          ? `+ ${formatBRL(costBreakdown.extraSalonsCost)}`
                          : 'R$ 0,00'}
                      </div>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenSalonModal();
                        }}
                        className="text-[10px] text-blue-700 hover:underline font-bold cursor-pointer"
                      >
                        Gerenciar salões
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] bg-white">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                        <Users className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">Equipe de Atendimento</span>
                          <span className="rounded bg-[#F1F5F9] border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {professionalsCount}{' '}
                            {professionalsCount === 1 ? 'profissional' : 'profissionais'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {costBreakdown.extraProfessionalsCount > 0
                            ? `1 incluso + ${costBreakdown.extraProfessionalsCount} adicionais (${formatBRL(
                                costBreakdown.extraProfessionalRate
                              )} cada)`
                            : 'Apenas profissional titular no salão'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900">
                        {costBreakdown.extraProfessionalsCost > 0
                          ? `+ ${formatBRL(costBreakdown.extraProfessionalsCost)}`
                          : 'R$ 0,00'}
                      </div>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenTeamModal();
                        }}
                        className="text-[10px] text-amber-700 hover:underline font-bold cursor-pointer"
                      >
                        Gerenciar equipe
                      </button>
                    </div>
                  </div>

                  {subscription.appliedVoucherCode && (
                    <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-200 bg-emerald-50">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                          <Tag className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                            <span>Cupom Aplicado: {subscription.appliedVoucherCode}</span>
                            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                              Ativo
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-800">
                            Desconto concedido pelo criador da plataforma
                          </div>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-2">
                        <span className="text-sm font-bold text-emerald-700">
                          - {formatBRL(discountAmount)}
                        </span>
                        <button
                          onClick={handleRemoveVoucher}
                          className="text-[10px] text-slate-500 hover:text-rose-600 underline ml-2 cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">Possui um Cupom ou Voucher de Desconto?</span>
                </div>
                <p className="text-[11px] text-slate-500 mb-3">
                  Insira o código promocional fornecido pelo criador da plataforma para abater na sua fatura.
                </p>

                <form onSubmit={handleApplyVoucher} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: INAUGURA30, VIP50OFF"
                    value={voucherCodeInput}
                    onChange={(e) => setVoucherCodeInput(e.target.value.toUpperCase())}
                    className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-mono uppercase text-slate-900 font-bold placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isApplyingVoucher || !voucherCodeInput.trim()}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition-all cursor-pointer"
                  >
                    {isApplyingVoucher ? 'Validando...' : 'Aplicar Cupom'}
                  </button>
                </form>

                {voucherFeedback && (
                  <div
                    className={`mt-3 p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                      voucherFeedback.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {voucherFeedback.type === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>{voucherFeedback.message}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    Precisa de um plano corporativo com mais de 10 unidades ou franquias?
                  </span>
                </div>
                <a
                  href="https://wa.me/5511999990000?text=Ol%C3%A1%2C%20gostaria%20de%20um%20plano%20personalizado%20para%20minha%20rede%20de%20sal%C3%B5es"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  Falar com o Criador
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </div>
            </>
          ) : activeTab === 'RATES_CONFIG' && isCreator ? (
            <form onSubmit={handleSavePricing} className="space-y-6">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="h-4 w-4 text-amber-600" />
                    Acesso Exclusivo do Criador do SaaS
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingRates(!isEditingRates)}
                    className="text-xs text-amber-700 hover:text-amber-900 font-bold underline cursor-pointer"
                  >
                    {isEditingRates ? 'Bloquear Edição' : 'Habilitar Edição'}
                  </button>
                </div>
                <p className="text-xs text-slate-700">
                  Defina os valores cobrados da plataforma. Apenas você tem permissão para alterar essas tarifas.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço Base da Assinatura (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      disabled={!isEditingRates}
                      value={pricingForm.basePrice}
                      onChange={(e) =>
                        setPricingForm({ ...pricingForm, basePrice: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold disabled:opacity-50 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço por Salão Adicional (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      disabled={!isEditingRates}
                      value={pricingForm.extraSalonPrice}
                      onChange={(e) =>
                        setPricingForm({
                          ...pricingForm,
                          extraSalonPrice: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold disabled:opacity-50 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preço por Profissional Adicional (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                    <input
                      type="number"
                      step="0.10"
                      disabled={!isEditingRates}
                      value={pricingForm.extraProfessionalPrice}
                      onChange={(e) =>
                        setPricingForm({
                          ...pricingForm,
                          extraProfessionalPrice: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-slate-900 font-bold disabled:opacity-50 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {isEditingRates && (
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPricingForm(subscription.pricing);
                      setIsEditingRates(false);
                    }}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-5 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    Salvar Tabela de Preços
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500 font-bold">
                    <tr>
                      <th className="p-3">Data</th>
                      <th className="p-3">Referência</th>
                      <th className="p-3">Valor</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Comprovante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-slate-700">
                    {(subscription.invoices || []).map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="p-3">{inv.date}</td>
                        <td className="p-3 font-bold text-slate-900">{inv.description}</td>
                        <td className="p-3 font-extrabold text-slate-900">{formatBRL(inv.amount)}</td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              inv.status === 'PAGO'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current"></span>
                            {inv.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => window.print()}
                            className="text-slate-500 hover:text-slate-900 underline text-[11px] font-semibold cursor-pointer"
                          >
                            Recibo PDF
                          </button>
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
