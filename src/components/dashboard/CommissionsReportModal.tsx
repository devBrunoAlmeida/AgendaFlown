import React, { useState, useEffect } from 'react';
import {
  CommissionPayout,
  PaymentMethod,
  Professional,
  ProfessionalCommissionSummary,
  Transaction,
  UserProfile,
} from '../../types';
import { ApiService } from '../../lib/api';
import { formatBRL, formatDateBR } from '../../lib/whatsapp';
import {
  X,
  Award,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface CommissionsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  salonProfile?: UserProfile;
  professionals: Professional[];
  onPayoutCreated: (expenseTransaction: Transaction) => void;
  primaryColor?: string;
}

export const CommissionsReportModal: React.FC<CommissionsReportModalProps> = ({
  isOpen,
  onClose,
  salonProfile,
  professionals,
  onPayoutCreated,
  primaryColor = '#10b981',
}) => {
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [endDate, setEndDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [selectedProfId, setSelectedProfId] = useState<string>('ALL');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [isLoading, setIsLoading] = useState(false);
  const [isSettlingId, setIsSettlingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [summaryData, setSummaryData] = useState<{
    totals: {
      grossGenerated: number;
      totalPending: number;
      totalPaid: number;
      recordsCount: number;
    };
    professionals: ProfessionalCommissionSummary[];
    payouts: CommissionPayout[];
  }>({
    totals: { grossGenerated: 0, totalPending: 0, totalPaid: 0, recordsCount: 0 },
    professionals: [],
    payouts: [],
  });

  const loadSummary = async () => {
    setIsLoading(true);
    try {
      const res = await ApiService.getCommissionsSummary({
        salonId: salonProfile?.id,
        professionalId: selectedProfId,
        startDate,
        endDate,
      });
      if (res) {
        setSummaryData(res);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadSummary();
    }
  }, [isOpen, salonProfile?.id, selectedProfId, startDate, endDate]);

  if (!isOpen) return null;

  const handleSettlePayout = async (profSummary: ProfessionalCommissionSummary) => {
    if (profSummary.pendingAmount <= 0) return;
    if (
      !window.confirm(
        `Confirmar liquidação do repasse de ${formatBRL(profSummary.pendingAmount)} para ${
          profSummary.professionalName
        } via ${paymentMethod}? Uma saída categoria COMISSÃO será lançada automaticamente no Livro-Caixa.`
      )
    ) {
      return;
    }

    setIsSettlingId(profSummary.professionalId);
    setFeedback(null);
    try {
      const res = await ApiService.createCommissionPayout({
        salonId: salonProfile?.id,
        professionalId: profSummary.professionalId,
        paymentMethod,
        periodStart: startDate,
        periodEnd: endDate,
      });
      onPayoutCreated(res.expenseTransaction);
      setFeedback({
        type: 'success',
        message: `Repasse de ${formatBRL(res.payout.totalAmount)} para ${
          profSummary.professionalName
        } liquidado e lançado no Livro-Caixa!`,
      });
      await loadSummary();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Erro ao liquidar repasse de comissão.',
      });
    } finally {
      setIsSettlingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] p-5">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: `${primaryColor}15`,
                borderColor: `${primaryColor}35`,
                color: primaryColor,
              }}
            >
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Gestão de Comissões & Repasses da Equipe (v2.0)
              </h2>
              <p className="text-xs text-slate-500">
                Apuração automática sobre serviços, produtos home care e gorjetas com baixa integrada ao Livro-Caixa.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filters Toolbar */}
        <div className="border-b border-[#E2E8F0] bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 tabular-nums">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                De
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-semibold text-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                Até
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-semibold text-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                Profissional
              </label>
              <select
                value={selectedProfId}
                onChange={(e) => setSelectedProfId(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-semibold text-slate-900 focus:outline-none"
              >
                <option value="ALL">Toda a Equipe</option>
                {professionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                Meio de Pagamento do Repasse
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-emerald-700 focus:outline-none"
              >
                <option value="PIX">PIX</option>
                <option value="DINHEIRO">Dinheiro (Caixa)</option>
                <option value="DEBITO">Transferência / Débito</option>
                <option value="CREDITO">Cartão</option>
              </select>
            </div>
            <button
              type="button"
              onClick={loadSummary}
              className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] p-2 text-slate-600 cursor-pointer"
              title="Atualizar relatório"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mx-5 mt-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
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

        {/* Body */}
        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-5 tabular-nums">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <span className="text-[11px] font-bold uppercase text-slate-500">
                Produção Bruta no Período
              </span>
              <p className="text-xl font-black text-slate-900 mt-1">
                {formatBRL(summaryData.totals.grossGenerated)}
              </p>
              <span className="text-[11px] text-slate-500">
                {summaryData.totals.recordsCount} atendimentos comissionados
              </span>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <span className="text-[11px] font-bold uppercase text-amber-800">
                Comissões Pendentes a Pagar
              </span>
              <p className="text-xl font-black text-amber-800 mt-1">
                {formatBRL(summaryData.totals.totalPending)}
              </p>
              <span className="text-[11px] text-amber-700">
                Prontas para liquidação em 1 clique
              </span>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <span className="text-[11px] font-bold uppercase text-emerald-800">
                Total de Repasses Liquidados
              </span>
              <p className="text-xl font-black text-emerald-700 mt-1">
                {formatBRL(summaryData.totals.totalPaid)}
              </p>
              <span className="text-[11px] text-emerald-700">
                Já lançados como saída no Livro-Caixa
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            {summaryData.professionals.map((prof) => (
              <div
                key={prof.professionalId}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: prof.color }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{prof.professionalName}</h3>
                        <span className="rounded bg-white border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {prof.serviceCommissionRate}% Serv. | {prof.productCommissionRate}% Prod.
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {prof.role} • {prof.recordsCount} atendimento(s) no período
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block font-semibold">Saldo Pendente</span>
                      <span className="text-sm font-extrabold text-amber-800">
                        {formatBRL(prof.pendingAmount)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={
                        prof.pendingAmount <= 0 || isSettlingId === prof.professionalId
                      }
                      onClick={() => handleSettlePayout(prof)}
                      style={
                        prof.pendingAmount > 0 ? { backgroundColor: primaryColor } : undefined
                      }
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all ${
                        prof.pendingAmount > 0
                          ? 'text-white shadow-xs hover:opacity-95 cursor-pointer'
                          : 'bg-[#E2E8F0] text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {isSettlingId === prof.professionalId
                        ? 'Liquidando...'
                        : prof.pendingAmount > 0
                        ? `Liquidar Repasse (${formatBRL(prof.pendingAmount)})`
                        : 'Sem Pendências'}
                    </button>
                  </div>
                </div>

                {prof.records.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {prof.records.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-slate-500 mr-2">
                            {formatDateBR(rec.date)}
                          </span>
                          <span className="text-slate-800 font-semibold truncate">
                            {rec.description || 'Atendimento concluído'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-slate-500 text-[11px]">
                            Bruto: {formatBRL(rec.serviceAmount + rec.productAmount + rec.tipAmount)}
                          </span>
                          <span className="font-bold text-slate-900">
                            Comissão: {formatBRL(rec.commissionAmount)}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              rec.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {rec.status === 'PAID' ? 'PAGO' : 'PENDENTE'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
