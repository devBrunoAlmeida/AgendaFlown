import React, { useState, useEffect, useMemo } from 'react';
import {
  Transaction,
  Appointment,
  PaymentMethod,
  DailyCashClosing,
  UserProfile,
  UserAccount,
  Professional,
} from '../../types';
import { formatBRL, formatDateBR, createDailyClosingWhatsAppLink, createDailyClosingWhatsAppText } from '../../lib/whatsapp';
import {
  X,
  Lock,
  Unlock,
  Calendar,
  DollarSign,
  TrendingUp,
  TrendingDown,
  CreditCard,
  QrCode,
  Banknote,
  CheckCircle2,
  AlertTriangle,
  Share2,
  Copy,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Users,
} from 'lucide-react';

interface DailyCashClosingModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  transactions: Transaction[];
  appointments: Appointment[];
  professionals?: Professional[];
  salonProfile: UserProfile;
  currentUser?: UserAccount | null;
  existingClosing?: DailyCashClosing | null;
  onSaveClosing: (closing: DailyCashClosing) => void;
  onReopenClosing?: (closingId: string) => void;
  primaryColor?: string;
}

export const DailyCashClosingModal: React.FC<DailyCashClosingModalProps> = ({
  isOpen,
  onClose,
  selectedDate,
  onChangeDate,
  transactions,
  appointments,
  salonProfile,
  currentUser,
  existingClosing,
  onSaveClosing,
  onReopenClosing,
  primaryColor = '#10b981',
}) => {
  const [openingBalance, setOpeningBalance] = useState<number>(100);
  const [cashCounted, setCashCounted] = useState<number | ''>('');
  const [closedBy, setClosedBy] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [showAppointmentsList, setShowAppointmentsList] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  useEffect(() => {
    if (existingClosing) {
      setOpeningBalance(existingClosing.openingBalance);
      setCashCounted(existingClosing.cashCounted);
      setClosedBy(existingClosing.closedBy);
      setNotes(existingClosing.notes || '');
    } else {
      setOpeningBalance(100);
      setClosedBy(currentUser?.name || salonProfile.name || salonProfile.businessName || 'Operador');
      setNotes('');
    }
  }, [existingClosing, currentUser, salonProfile, selectedDate]);

  const dayData = useMemo(() => {
    const dayTransactions = transactions.filter(
      (t) => t.date === selectedDate && (t.status || 'ATIVO') === 'ATIVO' && !t.deletedAt
    );
    const activeAppIds = new Set(
      dayTransactions
        .filter((t) => t.type === 'ENTRADA' && t.appointmentId)
        .map((t) => t.appointmentId!)
    );
    const dayAppointments = appointments.filter(
      (a) =>
        a.date === selectedDate &&
        a.status === 'CONCLUIDO' &&
        (!a.transactionId || activeAppIds.has(a.id))
    );

    const totalInflow = dayTransactions
      .filter((t) => t.type === 'ENTRADA')
      .reduce((acc, t) => acc + t.amount, 0);

    const totalOutflow = dayTransactions
      .filter((t) => t.type === 'SAIDA')
      .reduce((acc, t) => acc + t.amount, 0);

    const netBalance = totalInflow - totalOutflow;

    const methods: PaymentMethod[] = ['PIX', 'CREDITO', 'DEBITO', 'DINHEIRO'];
    const methodLabels: Record<PaymentMethod, string> = {
      PIX: 'PIX',
      CREDITO: 'Cartão de Crédito',
      DEBITO: 'Cartão de Débito',
      DINHEIRO: 'Dinheiro em Espécie',
    };

    const paymentBreakdown = methods.map((method) => {
      const matchingTxs = dayTransactions.filter(
        (t) => t.type === 'ENTRADA' && t.paymentMethod === method
      );
      const amount = matchingTxs.reduce((sum, t) => sum + t.amount, 0);
      return {
        method,
        label: methodLabels[method],
        amount,
        count: matchingTxs.length,
      };
    });

    const cashInflow = dayTransactions
      .filter((t) => t.type === 'ENTRADA' && t.paymentMethod === 'DINHEIRO')
      .reduce((sum, t) => sum + t.amount, 0);

    const cashOutflow = dayTransactions
      .filter((t) => t.type === 'SAIDA' && t.paymentMethod === 'DINHEIRO')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      dayTransactions,
      dayAppointments,
      totalInflow,
      totalOutflow,
      netBalance,
      paymentBreakdown,
      cashInflow,
      cashOutflow,
    };
  }, [transactions, appointments, selectedDate]);

  const cashExpected = useMemo(() => {
    const opening = Number(openingBalance) || 0;
    return opening + dayData.cashInflow - dayData.cashOutflow;
  }, [openingBalance, dayData.cashInflow, dayData.cashOutflow]);

  useEffect(() => {
    if (!existingClosing && cashCounted === '') {
      setCashCounted(cashExpected);
    }
  }, [cashExpected, existingClosing, cashCounted]);

  const cashDifference = useMemo(() => {
    const counted = typeof cashCounted === 'number' ? cashCounted : 0;
    return counted - cashExpected;
  }, [cashCounted, cashExpected]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalCounted = typeof cashCounted === 'number' ? cashCounted : 0;
    const finalDifference = finalCounted - cashExpected;

    const closing: DailyCashClosing = {
      id: existingClosing?.id || `close_${selectedDate}_${Date.now()}`,
      salonId: salonProfile.id,
      date: selectedDate,
      closedAt: new Date().toISOString(),
      closedBy: closedBy.trim() || 'Operador',
      openingBalance: Number(openingBalance) || 0,
      totalInflow: dayData.totalInflow,
      totalOutflow: dayData.totalOutflow,
      netBalance: dayData.netBalance,
      appointmentsCount: dayData.dayAppointments.length,
      paymentBreakdown: dayData.paymentBreakdown,
      cashExpected,
      cashCounted: finalCounted,
      cashDifference: finalDifference,
      notes: notes.trim() || undefined,
      status: 'FECHADO',
    };

    onSaveClosing(closing);
  };

  const handleCopyReport = () => {
    if (!existingClosing) return;
    const text = createDailyClosingWhatsAppText(existingClosing, salonProfile.businessName);
    navigator.clipboard.writeText(text);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2500);
  };

  const isToday = selectedDate === new Date().toISOString().slice(0, 10);
  const isClosed = Boolean(existingClosing);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden my-6">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] p-5 sm:p-6 bg-[#F8FAFC]">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: `${primaryColor}15`,
                borderColor: `${primaryColor}35`,
                color: primaryColor,
              }}
            >
              {isClosed ? <Lock className="h-6 w-6" /> : <Unlock className="h-6 w-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Fechamento de Caixa Diário
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    isClosed
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                      : 'bg-amber-100 border-amber-300 text-amber-800'
                  }`}
                >
                  {isClosed ? 'CAIXA FECHADO' : 'CAIXA EM ABERTO'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Apure o faturamento, confira a gaveta de dinheiro e encerre as operações do dia no {salonProfile.businessName}.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-3 bg-white border-b border-[#E2E8F0] tabular-nums">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span className="text-xs text-slate-500 font-semibold">Data de Referência:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
            />
            {isToday && (
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                Hoje
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-xs text-slate-500">
            <span>Atendimentos:</span>
            <strong className="text-slate-900">{dayData.dayAppointments.length} clientes</strong>
            <span className="mx-1">•</span>
            <span>Lançamentos:</span>
            <strong className="text-slate-900">{dayData.dayTransactions.length} movim.</strong>
          </div>
        </div>

        {existingClosing && (
          <div className="mx-5 sm:mx-6 mt-4 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs tabular-nums">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-900">
                  Caixa de {formatDateBR(existingClosing.date)} fechado com sucesso!
                </p>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  Fechado por <strong>{existingClosing.closedBy}</strong> em{' '}
                  {new Date(existingClosing.closedAt).toLocaleDateString('pt-BR')} às{' '}
                  {new Date(existingClosing.closedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <a
                href={createDailyClosingWhatsAppLink(existingClosing, salonProfile.businessName)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-all"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Enviar no WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopyReport}
                className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedSuccess ? 'Copiado!' : 'Copiar'}</span>
              </button>

              {onReopenClosing && (
                <button
                  type="button"
                  onClick={() => onReopenClosing(existingClosing.id)}
                  className="flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 underline ml-1 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reabrir</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto tabular-nums">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Entradas do Dia</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-extrabold text-slate-900">
                {formatBRL(dayData.totalInflow)}
              </p>
              <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                {dayData.dayAppointments.length} atendimentos + avulsos
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Despesas do Dia</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <TrendingDown className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-extrabold text-slate-900">
                {formatBRL(dayData.totalOutflow)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sangrias, insumos e custos
              </p>
            </div>

            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: dayData.netBalance >= 0 ? `${primaryColor}10` : '#fef2f2',
                borderColor: dayData.netBalance >= 0 ? `${primaryColor}35` : '#fecdd3',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">Resultado do Dia</span>
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-lg font-bold text-xs"
                  style={{
                    backgroundColor: dayData.netBalance >= 0 ? `${primaryColor}20` : '#fee2e2',
                    color: dayData.netBalance >= 0 ? primaryColor : '#e11d48',
                  }}
                >
                  <DollarSign className="h-3.5 w-3.5" />
                </span>
              </div>
              <p
                className="mt-2 text-2xl font-black tracking-tight"
                style={{
                  color: dayData.netBalance >= 0 ? primaryColor : '#e11d48',
                }}
              >
                {formatBRL(dayData.netBalance)}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {dayData.netBalance >= 0 ? 'Lucro líquido operacional' : 'Déficit no dia'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Recebimentos por Forma de Pagamento no Dia
              </h3>
              <span className="text-[11px] text-slate-500">
                Total faturado: {formatBRL(dayData.totalInflow)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {dayData.paymentBreakdown.map((item) => {
                const icons: Record<PaymentMethod, React.ReactNode> = {
                  PIX: <QrCode className="h-4 w-4 text-emerald-600" />,
                  CREDITO: <CreditCard className="h-4 w-4 text-blue-600" />,
                  DEBITO: <CreditCard className="h-4 w-4 text-teal-600" />,
                  DINHEIRO: <Banknote className="h-4 w-4 text-amber-600" />,
                };

                return (
                  <div
                    key={item.method}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-3"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      {icons[item.method]}
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        {item.label}
                      </span>
                    </div>
                    <p className="text-base font-extrabold text-slate-900">{formatBRL(item.amount)}</p>
                    <span className="text-[10px] text-slate-500">
                      {item.count} {item.count === 1 ? 'recebimento' : 'recebimentos'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {dayData.dayAppointments.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAppointmentsList(!showAppointmentsList)}
                className="w-full flex items-center justify-between p-3.5 text-xs text-slate-700 hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-600" />
                  <span className="font-bold text-slate-900">
                    Ver {dayData.dayAppointments.length} Atendimentos Concluídos no Dia
                  </span>
                </div>
                {showAppointmentsList ? (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                )}
              </button>

              {showAppointmentsList && (
                <div className="border-t border-[#E2E8F0] divide-y divide-[#E2E8F0] bg-white p-2 max-h-48 overflow-y-auto">
                  {dayData.dayAppointments.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between py-2 px-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{app.clientName}</span>
                          <span className="text-[10px] text-slate-500">às {app.startTime}</span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {app.serviceName}{app.professionalName ? ` • ${app.professionalName}` : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-emerald-700">
                          {formatBRL(app.finalAmount || app.servicePrice)}
                        </span>
                        <span className="block text-[10px] text-slate-500 uppercase">
                          {app.paymentMethod || 'PIX'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cash Drawer Reconciliation Section */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <Banknote className="h-5 w-5 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Conferência da Gaveta (Dinheiro em Espécie)
                </h3>
              </div>
              <span className="text-xs text-slate-500">Troco e conferência física</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Fundo de Troco (Abertura da Gaveta)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={isClosed}
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(parseFloat(e.target.value) || 0)}
                    placeholder="100.00"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Dinheiro Físico Contado no Fechamento <span className="text-emerald-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    disabled={isClosed}
                    value={cashCounted}
                    onChange={(e) =>
                      setCashCounted(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)
                    }
                    placeholder="0.00"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>(+) Fundo de Troco Inicial:</span>
                <span className="font-bold text-slate-900">{formatBRL(openingBalance)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>(+) Entradas em Dinheiro no Dia:</span>
                <span className="font-bold text-emerald-700">+{formatBRL(dayData.cashInflow)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>(-) Saídas/Sangrias em Dinheiro:</span>
                <span className="font-bold text-rose-600">-{formatBRL(dayData.cashOutflow)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-1.5 text-sm">
                <span className="font-bold text-slate-900">(=) Dinheiro Esperado no Caixa:</span>
                <span className="font-black text-slate-900">{formatBRL(cashExpected)}</span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 flex items-center justify-between text-xs ${
                cashDifference === 0
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : cashDifference > 0
                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {cashDifference === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                <span className="font-medium">
                  {cashDifference === 0
                    ? 'Conferência perfeita! O dinheiro contado bate exatamente com o esperado.'
                    : cashDifference > 0
                    ? `Sobra de caixa identificada na gaveta (+${formatBRL(cashDifference)}).`
                    : `Falta de caixa identificada na gaveta (${formatBRL(cashDifference)}).`}
                </span>
              </div>
              <strong className="text-sm font-black whitespace-nowrap">
                {cashDifference > 0 ? `+${formatBRL(cashDifference)}` : formatBRL(cashDifference)}
              </strong>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Responsável pelo Fechamento <span className="text-emerald-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={isClosed}
                  value={closedBy}
                  onChange={(e) => setClosedBy(e.target.value)}
                  placeholder="Nome do gerente ou operador"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observações do Fechamento (Opcional)
                </label>
                <input
                  type="text"
                  disabled={isClosed}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Turno encerrado às 19h sem ocorrências"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0]">
              <div className="text-xs text-slate-500">
                Resultado apurado: <strong className="text-slate-900">{formatBRL(dayData.netBalance)}</strong>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] transition-colors"
                >
                  Fechar Janela
                </button>

                {!isClosed ? (
                  <button
                    type="submit"
                    style={{ backgroundColor: primaryColor }}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Confirmar Fechamento de Caixa ({formatDateBR(selectedDate)})</span>
                  </button>
                ) : existingClosing ? (
                  <a
                    href={createDailyClosingWhatsAppLink(existingClosing, salonProfile.businessName)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Compartilhar Relatório</span>
                  </a>
                ) : null}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
