import React, { useState, useMemo, useEffect } from 'react';
import {
  Transaction,
  Appointment,
  TransactionType,
  TransactionCategory,
  PaymentMethod,
  Professional,
  UserProfile,
  UserAccount,
  DailyCashClosing,
} from '../../types';
import {
  calculateFinancialSummary,
  exportTransactionsToCSV,
  isTransactionActive,
} from '../../lib/finance';
import { formatBRL, formatDateBR, createDailyClosingWhatsAppLink } from '../../lib/whatsapp';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';
import { DailyCashClosingModal } from './DailyCashClosingModal';
import { CommissionsReportModal } from './CommissionsReportModal';
import {
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Download,
  Plus,
  X,
  CreditCard,
  QrCode,
  Banknote,
  Award,
  PieChart,
  Users,
  Lock,
  Unlock,
  CheckCircle2,
  Share2,
  History,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';

interface FinancialDashboardProps {
  transactions: Transaction[];
  appointments: Appointment[];
  professionals?: Professional[];
  salonProfile?: UserProfile;
  currentUser?: UserAccount | null;
  onAddTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onDeleteTransaction?: (id: string) => void;
  onReverseTransaction?: (id: string, reason: string) => Promise<void> | void;
  primaryColor?: string;
}

const QUICK_REVERSAL_REASONS = [
  'PIX não caiu',
  'Valor incorreto',
  'Forma de pagamento errada',
  'Desistência do cliente',
  'Lançamento em duplicidade',
];

export const FinancialDashboard: React.FC<FinancialDashboardProps> = ({
  transactions,
  appointments,
  professionals = [],
  salonProfile,
  currentUser,
  onAddTransaction,
  onDeleteTransaction,
  onReverseTransaction,
  primaryColor = '#10b981',
}) => {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    return new Date().toISOString().slice(0, 7);
  });

  const [activeSubTab, setActiveSubTab] = useState<'geral' | 'fechamento'>('geral');
  const [transactionTypeFilter, setTransactionTypeFilter] = useState<
    'ALL' | 'ENTRADA' | 'SAIDA' | 'ESTORNADO'
  >('ALL');
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [isCommissionsModalOpen, setIsCommissionsModalOpen] = useState(false);

  // Modal de Estorno Contábil Imutável
  const [reversingTx, setReversingTx] = useState<Transaction | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversalError, setReversalError] = useState<string | null>(null);
  const [isSubmittingReversal, setIsSubmittingReversal] = useState(false);

  const currentSalon = salonProfile || StorageService.getCurrentSalon(currentUser);

  const [dailyClosings, setDailyClosings] = useState<DailyCashClosing[]>(() => {
    return StorageService.getDailyClosings(currentSalon?.id);
  });
  const [isClosingModalOpen, setIsClosingModalOpen] = useState(false);
  const [closingDate, setClosingDate] = useState(() => new Date().toISOString().slice(0, 10));

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const closedDatesSet = useMemo(() => {
    return new Set(
      dailyClosings.filter((c) => c.status === 'FECHADO').map((c) => c.date)
    );
  }, [dailyClosings]);

  const todayClosing = useMemo(() => {
    return dailyClosings.find((c) => c.date === todayStr) || null;
  }, [dailyClosings, todayStr]);

  const selectedDateClosing = useMemo(() => {
    return dailyClosings.find((c) => c.date === closingDate) || null;
  }, [dailyClosings, closingDate]);

  const todayStats = useMemo(() => {
    const dayTxs = transactions.filter(
      (t) => t.date === todayStr && isTransactionActive(t)
    );
    const activeAppIds = new Set(
      dayTxs
        .filter((t) => t.type === 'ENTRADA' && t.appointmentId)
        .map((t) => t.appointmentId!)
    );
    const dayApps = appointments.filter(
      (a) =>
        a.date === todayStr &&
        a.status === 'CONCLUIDO' &&
        (!a.transactionId || activeAppIds.has(a.id))
    );
    const inflow = dayTxs
      .filter((t) => t.type === 'ENTRADA')
      .reduce((s, t) => s + t.amount, 0);
    const outflow = dayTxs
      .filter((t) => t.type === 'SAIDA')
      .reduce((s, t) => s + t.amount, 0);
    return {
      inflow,
      outflow,
      net: inflow - outflow,
      appointmentsCount: dayApps.length,
      txCount: dayTxs.length,
    };
  }, [transactions, appointments, todayStr]);

  const selectedDateStats = useMemo(() => {
    const dayTxs = transactions.filter(
      (t) => t.date === closingDate && isTransactionActive(t)
    );
    const activeAppIds = new Set(
      dayTxs
        .filter((t) => t.type === 'ENTRADA' && t.appointmentId)
        .map((t) => t.appointmentId!)
    );
    const dayApps = appointments.filter(
      (a) =>
        a.date === closingDate &&
        a.status === 'CONCLUIDO' &&
        (!a.transactionId || activeAppIds.has(a.id))
    );
    const inflow = dayTxs
      .filter((t) => t.type === 'ENTRADA')
      .reduce((s, t) => s + t.amount, 0);
    const outflow = dayTxs
      .filter((t) => t.type === 'SAIDA')
      .reduce((s, t) => s + t.amount, 0);
    return {
      inflow,
      outflow,
      net: inflow - outflow,
      appointmentsCount: dayApps.length,
      txCount: dayTxs.length,
    };
  }, [transactions, appointments, closingDate]);

  useEffect(() => {
    ApiService.getDailyClosings().then((serverClosings) => {
      if (serverClosings && serverClosings.length > 0) {
        const forThisSalon = serverClosings.filter(
          (c) => !c.salonId || c.salonId === currentSalon?.id
        );
        setDailyClosings(forThisSalon);
      }
    });
  }, [currentSalon?.id]);

  const handleSaveClosing = (closing: DailyCashClosing) => {
    const closingWithSalon = { ...closing, salonId: currentSalon?.id };
    const updated = StorageService.saveDailyClosing(closingWithSalon, currentSalon?.id);
    ApiService.saveDailyClosing(closingWithSalon);
    setDailyClosings(updated);
  };

  const handleReopenClosing = (closingId: string) => {
    const updated = StorageService.deleteDailyClosing(closingId, currentSalon?.id);
    ApiService.deleteDailyClosing(closingId);
    setDailyClosings(updated);
  };

  const [txType, setTxType] = useState<TransactionType>('SAIDA');
  const [txCategory, setTxCategory] = useState<TransactionCategory>('FORNECEDOR');
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState<number | ''>('');
  const [txPaymentMethod, setTxPaymentMethod] = useState<PaymentMethod>('PIX');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newTxError, setNewTxError] = useState<string | null>(null);

  const summary = useMemo(() => {
    return calculateFinancialSummary(transactions, appointments, selectedMonth, professionals);
  }, [transactions, appointments, selectedMonth, professionals]);

  const allMonthTransactions = useMemo(() => {
    return transactions
      .filter((t) => t.date.startsWith(selectedMonth))
      .sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        return cmp !== 0 ? cmp : (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [transactions, selectedMonth]);

  const reversedCountInMonth = useMemo(() => {
    return allMonthTransactions.filter((t) => !isTransactionActive(t)).length;
  }, [allMonthTransactions]);

  const monthTransactions = useMemo(() => {
    return allMonthTransactions.filter((t) => {
      const isActive = isTransactionActive(t);
      if (transactionTypeFilter === 'ESTORNADO') {
        return !isActive;
      }
      if (transactionTypeFilter === 'ENTRADA') {
        return isActive && t.type === 'ENTRADA';
      }
      if (transactionTypeFilter === 'SAIDA') {
        return isActive && t.type === 'SAIDA';
      }
      return true;
    });
  }, [allMonthTransactions, transactionTypeFilter]);

  const handleCreateTx = (e: React.FormEvent) => {
    e.preventDefault();
    setNewTxError(null);
    if (!txAmount || Number(txAmount) <= 0 || !txDescription.trim()) return;

    if (closedDatesSet.has(txDate)) {
      setNewTxError(
        `O caixa do dia ${formatDateBR(txDate)} já está FECHADO. Reabra o caixa dessa data caso precise registrar novos lançamentos.`
      );
      return;
    }

    onAddTransaction({
      type: txType,
      category: txCategory,
      description: txDescription.trim(),
      amount: Number(txAmount),
      paymentMethod: txPaymentMethod,
      date: txDate,
      status: 'ATIVO',
    });

    setIsNewTxModalOpen(false);
    setTxDescription('');
    setTxAmount('');
  };

  const openReversalModal = (tx: Transaction) => {
    setReversingTx(tx);
    setReversalReason('');
    setReversalError(null);
  };

  const handleConfirmReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingTx) return;

    const cleanReason = reversalReason.trim();
    if (cleanReason.length < 3) {
      setReversalError('Informe um motivo com pelo menos 3 caracteres para registrar o estorno.');
      return;
    }

    if (closedDatesSet.has(reversingTx.date)) {
      setReversalError(
        `Operação bloqueada: o caixa de ${formatDateBR(reversingTx.date)} está FECHADO.`
      );
      return;
    }

    setIsSubmittingReversal(true);
    setReversalError(null);
    try {
      if (onReverseTransaction) {
        await onReverseTransaction(reversingTx.id, cleanReason);
      } else if (onDeleteTransaction) {
        onDeleteTransaction(reversingTx.id);
      }
      setReversingTx(null);
      setReversalReason('');
    } catch (err: any) {
      setReversalError(
        err?.message || 'Não foi possível estornar este lançamento. Verifique se o caixa está aberto.'
      );
    } finally {
      setIsSubmittingReversal(false);
    }
  };

  const paymentMethodIcons: Record<PaymentMethod, React.ReactNode> = {
    PIX: <QrCode className="h-4 w-4 text-emerald-600" />,
    CREDITO: <CreditCard className="h-4 w-4 text-blue-600" />,
    DEBITO: <CreditCard className="h-4 w-4 text-teal-600" />,
    DINHEIRO: <Banknote className="h-4 w-4 text-amber-600" />,
  };

  if (currentUser?.role === 'PROFISSIONAL') {
    return (
      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-8 sm:p-12 text-center max-w-xl mx-auto my-12 shadow-sm">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 mx-auto mb-4">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">
          Acesso Financeiro Restrito
        </h2>
        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
          Você está autenticado como profissional da equipe de{' '}
          <strong>{currentSalon?.businessName || 'este salão'}</strong>. Por diretrizes de
          privacidade contábil, o fluxo de caixa geral, saídas/despesas operacionais e fechamentos
          diários de caixa são restritos à administração e proprietários do estabelecimento.
        </p>
        <div className="mt-6 p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-left text-xs">
          <p className="font-semibold text-emerald-700 flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Recursos liberados para o seu perfil:</span>
          </p>
          <ul className="space-y-1.5 text-slate-600 text-[11px]">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>
                Sua esteira de agendamentos e lista de clientes na aba{' '}
                <strong>Agenda & Triagem</strong>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>
                Bloqueios pontuais de horários pessoais na aba{' '}
                <strong>Grade & Bloqueios</strong>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>
                Consulta ao catálogo oficial na aba <strong>Serviços</strong>
              </span>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header: Title, Month Selector & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Fluxo de Caixa & Gestão Financeira
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Apuração contábil em tempo real, estorno auditável sem perda de histórico e fechamento
            de caixa diário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsCommissionsModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 transition-colors cursor-pointer"
          >
            <Award className="h-3.5 w-3.5 text-amber-600" />
            <span>Comissões & Repasses</span>
          </button>

          <button
            id="btn-export-csv"
            onClick={() => exportTransactionsToCSV(monthTransactions)}
            className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            title="Exportar livro-caixa em formato CSV para Excel/Contabilidade"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden md:inline">Exportar CSV</span>
          </button>

          <button
            id="btn-new-transaction"
            onClick={() => {
              setNewTxError(null);
              setIsNewTxModalOpen(true);
            }}
            style={{ backgroundColor: primaryColor }}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-all hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>

      {/* Daily Cash Register Status Banner */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-2xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                todayClosing
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                  : 'border-amber-200 bg-amber-50 text-amber-600'
              }`}
            >
              {todayClosing ? <Lock className="h-6 w-6" /> : <Unlock className="h-6 w-6" />}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900 tabular-nums">
                  Caixa de Hoje ({formatDateBR(todayStr)})
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                    todayClosing
                      ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                      : 'border-amber-300 bg-amber-100 text-amber-800'
                  }`}
                >
                  {todayClosing ? 'FECHADO' : 'EM ABERTO'}
                </span>
                {todayClosing && (
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    por {todayClosing.closedBy} às{' '}
                    {new Date(todayClosing.closedAt).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-4 sm:gap-6 mt-2.5 flex-wrap text-xs tabular-nums">
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">
                    Faturamento do Dia
                  </span>
                  <span className="font-extrabold text-slate-900 text-base">
                    {formatBRL(todayStats.inflow)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">
                    Despesas do Dia
                  </span>
                  <span className="font-extrabold text-rose-600 text-base">
                    {formatBRL(todayStats.outflow)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">
                    Resultado Líquido do Dia
                  </span>
                  <span
                    className={`font-black text-lg ${
                      todayStats.net >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formatBRL(todayStats.net)}
                  </span>
                </div>
                <div className="hidden sm:block pl-3 border-l border-[#E2E8F0]">
                  <span className="text-slate-500 block text-[10px] font-semibold">
                    Atendimentos Faturados
                  </span>
                  <span className="font-bold text-slate-800">
                    {todayStats.appointmentsCount} clientes
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center shrink-0">
            <button
              onClick={() => {
                setClosingDate(todayStr);
                setIsClosingModalOpen(true);
              }}
              style={!todayClosing ? { backgroundColor: primaryColor } : undefined}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all shadow-xs cursor-pointer ${
                !todayClosing
                  ? 'text-white hover:opacity-90'
                  : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              {todayClosing ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Ver Fechamento de Hoje</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Fechar Caixa de Hoje</span>
                </>
              )}
            </button>

            {todayClosing && (
              <a
                href={createDailyClosingWhatsAppLink(todayClosing, currentSalon.businessName)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] px-3 py-2.5 text-xs font-semibold text-slate-800 transition-colors"
                title="Enviar resumo do dia no WhatsApp"
              >
                <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Sub-tabs Navigation */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab('geral')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'geral'
                ? 'bg-white border border-[#E2E8F0] text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 hover:bg-[#F1F5F9]'
            }`}
          >
            <PieChart className="h-3.5 w-3.5 text-emerald-600" />
            <span>Visão Geral Mensal & Extrato</span>
          </button>

          <button
            onClick={() => setActiveSubTab('fechamento')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'fechamento'
                ? 'bg-white border border-[#E2E8F0] text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 hover:bg-[#F1F5F9]'
            }`}
          >
            <Lock className="h-3.5 w-3.5 text-amber-600" />
            <span>Fechamento Diário & Histórico</span>
            <span className="ml-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] text-slate-600 border border-[#E2E8F0] tabular-nums">
              {dailyClosings.length}{' '}
              {dailyClosings.length === 1 ? 'dia registrado' : 'dias registrados'}
            </span>
          </button>
        </div>

        {activeSubTab === 'fechamento' && (
          <button
            onClick={() => {
              setClosingDate(todayStr);
              setIsClosingModalOpen(true);
            }}
            style={{ backgroundColor: primaryColor }}
            className="hidden sm:flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-all shadow-xs cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Novo Fechamento</span>
          </button>
        )}
      </div>

      {/* VIEW: FECHAMENTO DIÁRIO & HISTÓRICO */}
      {activeSubTab === 'fechamento' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-emerald-600" />
                  <span>Consultar ou Fechar Caixa por Data</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Escolha qualquer dia para verificar o faturamento ativo, saídas, resultado
                  líquido e registrar a conferência.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={closingDate}
                  onChange={(e) => setClosingDate(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setClosingDate(todayStr)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                    closingDate === todayStr
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hoje
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-[11px] text-slate-500 font-semibold">Status do Dia</span>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold border ${
                      selectedDateClosing
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                        : 'border-amber-300 bg-amber-100 text-amber-800'
                    }`}
                  >
                    {selectedDateClosing ? 'FECHADO' : 'EM ABERTO'}
                  </span>
                </div>
                {selectedDateClosing && (
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Por {selectedDateClosing.closedBy}
                  </span>
                )}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-[11px] text-slate-500 font-semibold">Entradas no Dia</span>
                <p className="text-lg font-extrabold text-slate-900 mt-1">
                  {formatBRL(selectedDateStats.inflow)}
                </p>
                <span className="text-[10px] text-emerald-700 font-medium">
                  {selectedDateStats.appointmentsCount} atendimentos faturados
                </span>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-[11px] text-slate-500 font-semibold">Despesas no Dia</span>
                <p className="text-lg font-extrabold text-rose-600 mt-1">
                  {formatBRL(selectedDateStats.outflow)}
                </p>
                <span className="text-[10px] text-slate-500">Custos operacionais</span>
              </div>

              <div
                className="rounded-xl border p-3.5 flex flex-col justify-between"
                style={{
                  backgroundColor:
                    selectedDateStats.net >= 0 ? `${primaryColor}10` : '#fef2f2',
                  borderColor: selectedDateStats.net >= 0 ? `${primaryColor}35` : '#fecdd3',
                }}
              >
                <div>
                  <span className="text-[11px] font-bold text-slate-800">Resultado do Dia</span>
                  <p
                    className="text-xl font-black mt-0.5"
                    style={{
                      color: selectedDateStats.net >= 0 ? primaryColor : '#e11d48',
                    }}
                  >
                    {formatBRL(selectedDateStats.net)}
                  </p>
                </div>
                <div className="mt-2 flex justify-end">
                  <button
                    onClick={() => setIsClosingModalOpen(true)}
                    style={{ backgroundColor: primaryColor }}
                    className="rounded-lg px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 shadow-xs cursor-pointer"
                  >
                    {selectedDateClosing ? 'Ver / Editar Fechamento' : 'Realizar Fechamento'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F5F9] text-slate-700 border border-[#E2E8F0]">
                  <History className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Histórico de Caixas Fechados
                  </h2>
                  <p className="text-xs text-slate-500">
                    Registro de cada dia encerrado com resultado líquido, meios de recebimento e
                    conferência de gaveta.
                  </p>
                </div>
              </div>

              <div className="text-xs text-slate-500 tabular-nums">
                Total de dias arquivados:{' '}
                <strong className="text-slate-900">{dailyClosings.length}</strong>
              </div>
            </div>

            {dailyClosings.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-2xl bg-[#F1F5F9] text-slate-400">
                  <Lock className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Nenhum fechamento diário realizado até o momento.
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Ao final do expediente de hoje, clique no botão para apurar os números e realizar
                  o primeiro fechamento.
                </p>
                <button
                  onClick={() => {
                    setClosingDate(todayStr);
                    setIsClosingModalOpen(true);
                  }}
                  style={{ backgroundColor: primaryColor }}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Lock className="h-4 w-4" />
                  Fechar Caixa de Hoje
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                    <tr>
                      <th className="py-3 px-4">Data do Caixa</th>
                      <th className="py-3 px-4">Status & Responsável</th>
                      <th className="py-3 px-4 text-right">Entradas</th>
                      <th className="py-3 px-4 text-right">Despesas</th>
                      <th className="py-3 px-4 text-right">Resultado do Dia</th>
                      <th className="py-3 px-4 text-center">Atendimentos</th>
                      <th className="py-3 px-4 text-center">Gaveta Física</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {dailyClosings
                      .slice()
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((closing) => {
                        const isDiffZero = closing.cashDifference === 0;

                        return (
                          <tr
                            key={closing.id}
                            className="hover:bg-[#F8FAFC] transition-colors"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                <span className="font-bold text-slate-900">
                                  {formatDateBR(closing.date)}
                                </span>
                                {closing.date === todayStr && (
                                  <span className="rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] px-1.5 py-0.2 font-bold">
                                    Hoje
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {new Date(closing.closedAt).toLocaleTimeString('pt-BR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                                <Lock className="h-2.5 w-2.5" />
                                Fechado
                              </span>
                              <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
                                {closing.closedBy}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatBRL(closing.totalInflow)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-bold text-rose-600 whitespace-nowrap">
                              -{formatBRL(closing.totalOutflow)}
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <span
                                className={`font-black text-sm ${
                                  closing.netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {formatBRL(closing.netBalance)}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span className="rounded-md bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-1 text-[11px] font-bold text-slate-700">
                                {closing.appointmentsCount} clientes
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              {isDiffZero ? (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCircle2 className="h-3 w-3" />
                                  100% Conferido
                                </span>
                              ) : closing.cashDifference > 0 ? (
                                <span className="text-[11px] text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                                  Sobra (+{formatBRL(closing.cashDifference)})
                                </span>
                              ) : (
                                <span className="text-[11px] text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                                  Falta ({formatBRL(closing.cashDifference)})
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => {
                                    setClosingDate(closing.date);
                                    setIsClosingModalOpen(true);
                                  }}
                                  className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                                >
                                  Ver Detalhes
                                </button>

                                <a
                                  href={createDailyClosingWhatsAppLink(
                                    closing,
                                    currentSalon.businessName
                                  )}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 p-1.5 transition-colors"
                                  title="Enviar no WhatsApp"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </a>

                                <button
                                  onClick={() => handleReopenClosing(closing.id)}
                                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-rose-50 hover:text-rose-600 p-1.5 text-slate-500 transition-colors cursor-pointer"
                                  title="Reabrir Caixa deste dia"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW: VISÃO GERAL MENSAL */}
      {activeSubTab === 'geral' && (
        <div className="space-y-6">
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total de Entradas</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <ArrowUpRight className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {formatBRL(summary.totalInflow)}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <span>Receitas líquidas ativas no mês</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total de Saídas</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 border border-rose-200 text-rose-600">
                  <ArrowDownRight className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {formatBRL(summary.totalOutflow)}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-rose-600">
                <span>Despesas e retiradas ativas</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Saldo Líquido Mensal</span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                    summary.netBalance >= 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                      : 'bg-rose-50 border-rose-200 text-rose-600'
                  }`}
                >
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span
                  className={`text-2xl font-extrabold tracking-tight ${
                    summary.netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {formatBRL(summary.netBalance)}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                <span>{summary.netBalance >= 0 ? 'Lucro operacional' : 'Déficit no mês'}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Ticket Médio</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 border border-blue-200 text-blue-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {formatBRL(summary.averageTicket)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Previsão Confirmada:</span>
                <span className="font-bold text-emerald-700">
                  +{formatBRL(summary.projectedRevenue)}
                </span>
              </div>
            </div>
          </div>

          {/* Middle Section: Payment Methods Breakdown & Top Services Ranking */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 tabular-nums">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Receita por Meio de Pagamento
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  {summary.totalInflow > 0
                    ? 'Base: 100% das entradas ativas'
                    : 'Sem receitas ativas'}
                </span>
              </div>

              <div className="space-y-3.5">
                {summary.paymentMethodDistribution.map((item) => (
                  <div key={item.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {paymentMethodIcons[item.method]}
                        <span className="font-semibold text-slate-800">{item.label}</span>
                        <span className="text-[11px] text-slate-500">
                          ({item.count} recebimentos)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{formatBRL(item.total)}</span>
                        <span className="font-bold text-emerald-700 w-12 text-right">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-500 rounded-full"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Serviços Mais Vendidos & Rentáveis
                  </h2>
                </div>
                <span className="text-xs text-slate-500">Reconciliado com o caixa</span>
              </div>

              {summary.topServices.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  Nenhum recebimento ativo registrado neste mês.
                </div>
              ) : (
                <div className="space-y-3">
                  {summary.topServices.slice(0, 5).map((srv, idx) => {
                    const maxRev = summary.topServices[0]?.totalRevenue || 1;
                    const pct = Math.round((srv.totalRevenue / maxRev) * 100);

                    return (
                      <div
                        key={srv.serviceName}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                                idx === 0
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-[#F1F5F9] text-slate-700 border border-[#E2E8F0]'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="font-bold text-slate-900">{srv.serviceName}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-emerald-700">
                              {formatBRL(srv.totalRevenue)}
                            </span>
                            <span className="text-[11px] text-slate-500 ml-1.5">
                              ({srv.count}x)
                            </span>
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Team Financial Performance Section */}
          {summary.teamPerformance && summary.teamPerformance.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs tabular-nums">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Desempenho & Faturamento por Profissional
                  </h2>
                </div>
                <span className="text-xs text-slate-500">Receitas ativas faturadas no mês</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {summary.teamPerformance.map((prof) => {
                  const teamPerf = summary.teamPerformance ?? [];
                  const totalTeamRev =
                    teamPerf.reduce((acc, p) => acc + p.totalRevenue, 0) || 0;
                  const pct =
                    totalTeamRev > 0
                      ? Math.round((prof.totalRevenue / totalTeamRev) * 100)
                      : 0;

                  return (
                    <div
                      key={prof.professionalId}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: prof.color }}
                          />
                          <span className="text-sm font-bold text-slate-900">
                            {prof.professionalName}
                          </span>
                        </div>
                        <span className="rounded-md bg-white border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {prof.count} atend.
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between mt-3 mb-1.5">
                        <span className="text-xs text-slate-500">Faturamento:</span>
                        <span className="text-base font-extrabold text-emerald-700">
                          {formatBRL(prof.totalRevenue)}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden mt-2">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: prof.color,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                        <span>Participação</span>
                        <span className="font-bold text-slate-700">{pct}% da equipe</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cashbook Ledger Table (Livro-Caixa) */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#E2E8F0]">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Livro-Caixa (Extrato Contábil Imutável)
                </h2>
                <p className="text-xs text-slate-500">
                  Lançamentos estornados permanecem visíveis para auditoria e não entram na soma do
                  faturamento.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setTransactionTypeFilter('ALL')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    transactionTypeFilter === 'ALL'
                      ? 'bg-[#F1F5F9] text-slate-900 border border-[#E2E8F0]'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Todas ({allMonthTransactions.length})
                </button>
                <button
                  onClick={() => setTransactionTypeFilter('ENTRADA')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    transactionTypeFilter === 'ENTRADA'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Entradas
                </button>
                <button
                  onClick={() => setTransactionTypeFilter('SAIDA')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    transactionTypeFilter === 'SAIDA'
                      ? 'bg-rose-50 text-rose-800 border border-rose-200'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Saídas
                </button>
                <button
                  onClick={() => setTransactionTypeFilter('ESTORNADO')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    transactionTypeFilter === 'ESTORNADO'
                      ? 'bg-rose-100 text-rose-900 border border-rose-300 font-bold'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Estornados ({reversedCountInMonth})
                </button>
              </div>
            </div>

            {monthTransactions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Nenhuma transação encontrada para o filtro selecionado ({selectedMonth}).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                    <tr>
                      <th className="py-3 px-4">Data</th>
                      <th className="py-3 px-4">Tipo & Status</th>
                      <th className="py-3 px-4">Categoria</th>
                      <th className="py-3 px-4">Descrição / Auditoria de Estorno</th>
                      <th className="py-3 px-4">Pagamento</th>
                      <th className="py-3 px-4 text-right">Valor</th>
                      <th className="py-3 px-4 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {monthTransactions.map((tx) => {
                      const isInflow = tx.type === 'ENTRADA';
                      const isReversed = !isTransactionActive(tx);
                      const isDayClosed = closedDatesSet.has(tx.date);

                      return (
                        <tr
                          key={tx.id}
                          className={`transition-colors ${
                            isReversed
                              ? 'bg-[#F8FAFC]/80 text-slate-400'
                              : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span>{formatDateBR(tx.date)}</span>
                              {isDayClosed && (
                                <span
                                  className="inline-flex items-center text-amber-600"
                                  title="Caixa deste dia está FECHADO"
                                >
                                  <Lock className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isReversed
                                    ? 'bg-slate-100 text-slate-500 border border-slate-200'
                                    : isInflow
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {isInflow ? (
                                  <ArrowUpRight className="h-3 w-3" />
                                ) : (
                                  <ArrowDownRight className="h-3 w-3" />
                                )}
                                {isInflow ? 'Entrada' : 'Saída'}
                              </span>

                              {isReversed && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                                  Estornado
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            <span className="rounded bg-[#F1F5F9] border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-semibold">
                              {tx.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 max-w-sm">
                            <p
                              className={`font-semibold truncate ${
                                isReversed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900'
                              }`}
                            >
                              {tx.description}
                            </p>
                            {isReversed && (
                              <div className="mt-1 text-[11px] text-rose-700 font-medium leading-snug">
                                <span>
                                  Motivo: <strong>{tx.reversalReason || 'Não informado'}</strong>
                                </span>
                                {(tx.reversedBy || tx.reversedAt) && (
                                  <span className="block text-[10px] text-slate-500">
                                    Por {tx.reversedBy || 'Gestor'}
                                    {tx.reversedAt
                                      ? ` em ${new Date(tx.reversedAt).toLocaleString('pt-BR', {
                                          day: '2-digit',
                                          month: '2-digit',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}`
                                      : ''}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {tx.paymentMethod ? (
                              <div
                                className={`flex items-center gap-1.5 font-medium ${
                                  isReversed ? 'text-slate-400' : 'text-slate-700'
                                }`}
                              >
                                {paymentMethodIcons[tx.paymentMethod]}
                                <span>{tx.paymentMethod}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-extrabold whitespace-nowrap ${
                              isReversed
                                ? 'line-through text-slate-400'
                                : isInflow
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {isInflow ? '+' : '-'} {formatBRL(tx.amount)}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {isReversed ? (
                              <span
                                className="inline-flex items-center justify-center text-[11px] font-semibold text-slate-400 px-2 py-1"
                                title="Este lançamento já foi estornado e permanece no extrato para auditoria contábil"
                              >
                                Estornado
                              </span>
                            ) : isDayClosed ? (
                              <button
                                type="button"
                                disabled
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-slate-400 cursor-not-allowed opacity-70"
                                title={`Caixa de ${formatDateBR(tx.date)} fechado. Reabra o caixa dessa data caso precise estornar.`}
                              >
                                <Lock className="h-3 w-3" />
                                <span>Bloqueado</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openReversalModal(tx)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 transition-colors cursor-pointer"
                                title="Estornar lançamento contábil com registro de motivo"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Estornar</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Estorno Contábil Imutável */}
      {reversingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Estornar Lançamento do Caixa
                  </h3>
                  <p className="text-xs text-slate-500">
                    O lançamento não será apagado: ficará marcado como Estornado para auditoria.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReversingTx(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Resumo do Lançamento Alvo */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 truncate max-w-[230px]">
                  {reversingTx.description}
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    reversingTx.type === 'ENTRADA' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {reversingTx.type === 'ENTRADA' ? '+' : '-'} {formatBRL(reversingTx.amount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Data: <strong>{formatDateBR(reversingTx.date)}</strong> • Meio:{' '}
                  <strong>{reversingTx.paymentMethod || 'N/A'}</strong>
                </span>
                <span>Categoria: {reversingTx.category}</span>
              </div>
              {reversingTx.appointmentId && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1 font-medium">
                  ⚠️ Este lançamento está vinculado a um atendimento concluído. Ao estornar, o
                  agendamento voltará automaticamente para o status <strong>Confirmado</strong>.
                </p>
              )}
            </div>

            <form onSubmit={handleConfirmReversal} className="space-y-3.5 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  Selecione um motivo rápido ou descreva abaixo: *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REVERSAL_REASONS.map((quick) => {
                    const isSelected = reversalReason === quick;
                    return (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => {
                          setReversalReason(quick);
                          setReversalError(null);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'border-rose-500 bg-rose-50 text-rose-800 font-bold'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {quick}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Motivo do Estorno (mínimo 3 caracteres) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={reversalReason}
                  onChange={(e) => {
                    setReversalReason(e.target.value);
                    setReversalError(null);
                  }}
                  placeholder="Ex: PIX não caiu na conta, cliente trocou para cartão de crédito..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>

              {reversalError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{reversalError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReversingTx(null)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 font-semibold text-slate-700 hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReversal}
                  className="flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 font-extrabold text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReversal ? 'Estornando...' : 'Confirmar Estorno'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: New Transaction */}
      {isNewTxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Novo Lançamento no Caixa</h3>
                <p className="text-xs text-slate-500">
                  Registre despesas operacionais ou entradas extras avulsas.
                </p>
              </div>
              <button
                onClick={() => setIsNewTxModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTx} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('ENTRADA');
                    setTxCategory('PRODUTO');
                  }}
                  className={`rounded-xl py-2 font-bold text-center border transition-all cursor-pointer ${
                    txType === 'ENTRADA'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-500'
                  }`}
                >
                  + Entrada (Receita)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('SAIDA');
                    setTxCategory('FORNECEDOR');
                  }}
                  className={`rounded-xl py-2 font-bold text-center border transition-all cursor-pointer ${
                    txType === 'SAIDA'
                      ? 'border-rose-500 bg-rose-50 text-rose-800'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-500'
                  }`}
                >
                  - Saída (Despesa)
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Descrição do Lançamento *
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    txType === 'SAIDA'
                      ? 'Ex: Compra de luvas descartáveis, conta de luz'
                      : 'Ex: Venda de kit hidratante avulso'
                  }
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0,00"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Data *</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => {
                      setTxDate(e.target.value);
                      setNewTxError(null);
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categoria</label>
                  <select
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value as TransactionCategory)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  >
                    <option value="PRODUTO">Produto</option>
                    <option value="FORNECEDOR">Fornecedor / Insumos</option>
                    <option value="ALUGUEL">Aluguel / Sala</option>
                    <option value="EQUIPAMENTO">Equipamento / Manutenção</option>
                    <option value="MARKETING">Marketing / Anúncios</option>
                    <option value="SERVICO">Serviço</option>
                    <option value="OUTROS">Outros</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Meio de Pagamento
                  </label>
                  <select
                    value={txPaymentMethod}
                    onChange={(e) => setTxPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  >
                    <option value="PIX">PIX</option>
                    <option value="CREDITO">Cartão de Crédito</option>
                    <option value="DEBITO">Cartão de Débito</option>
                    <option value="DINHEIRO">Dinheiro</option>
                  </select>
                </div>
              </div>

              {newTxError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{newTxError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewTxModalOpen(false)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-save-new-tx"
                  style={{ backgroundColor: primaryColor }}
                  className="flex-1 rounded-xl py-2.5 font-bold text-white shadow-sm hover:opacity-95 transition-all"
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DailyCashClosingModal
        isOpen={isClosingModalOpen}
        onClose={() => setIsClosingModalOpen(false)}
        selectedDate={closingDate}
        onChangeDate={setClosingDate}
        transactions={transactions}
        appointments={appointments}
        professionals={professionals}
        salonProfile={currentSalon}
        currentUser={currentUser}
        existingClosing={selectedDateClosing}
        onSaveClosing={handleSaveClosing}
        onReopenClosing={handleReopenClosing}
        primaryColor={primaryColor}
      />

      <CommissionsReportModal
        isOpen={isCommissionsModalOpen}
        onClose={() => setIsCommissionsModalOpen(false)}
        salonProfile={currentSalon}
        professionals={professionals}
        primaryColor={primaryColor}
        onPayoutCreated={(expenseTx) => {
          onAddTransaction({
            salonId: expenseTx.salonId,
            professionalId: expenseTx.professionalId,
            professionalName: expenseTx.professionalName,
            type: expenseTx.type,
            category: expenseTx.category,
            description: expenseTx.description,
            amount: expenseTx.amount,
            paymentMethod: expenseTx.paymentMethod,
            date: expenseTx.date,
            status: 'ATIVO',
          });
        }}
      />
    </div>
  );
};
