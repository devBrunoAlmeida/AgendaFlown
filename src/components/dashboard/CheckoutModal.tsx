import React, { useState, useEffect } from 'react';
import { Appointment, PaymentMethod, Professional } from '../../types';
import { formatBRL } from '../../lib/whatsapp';
import {
  X,
  CreditCard,
  QrCode,
  Banknote,
  CheckCircle2,
  DollarSign,
  Tag,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

interface CheckoutModalProps {
  appointment: Appointment | null;
  professionals?: Professional[];
  isOpen: boolean;
  onClose: () => void;
  onCompleteCheckout: (data: {
    appointmentId: string;
    paymentMethod: PaymentMethod;
    finalAmount: number;
    additionalProductAmount?: number;
    productDescription?: string;
    tipAmount?: number;
  }) => void;
  primaryColor?: string;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  appointment,
  professionals = [],
  isOpen,
  onClose,
  onCompleteCheckout,
  primaryColor = '#10b981',
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [productAmount, setProductAmount] = useState<number>(0);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [productNote, setProductNote] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod(appointment?.paymentMethod || 'PIX');
      setDiscountAmount(0);
      setProductAmount(0);
      setTipAmount(0);
      setProductNote('');
    }
  }, [isOpen, appointment?.id, appointment?.paymentMethod]);

  if (!isOpen || !appointment) return null;

  const baseServicePrice = appointment.servicePrice;
  const netServiceAmount = Math.max(0, baseServicePrice - discountAmount);
  const calculatedTotal = Math.max(0, netServiceAmount + productAmount + tipAmount);

  const assignedProf =
    professionals.find((p) => p.id === appointment.professionalId) || professionals[0];
  const serviceRate = assignedProf?.serviceCommissionRate ?? 40;
  const productRate = assignedProf?.productCommissionRate ?? 15;
  const estimatedCommission = Number(
    ((netServiceAmount * serviceRate) / 100 + (productAmount * productRate) / 100 + tipAmount).toFixed(2)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCompleteCheckout({
      appointmentId: appointment.id,
      paymentMethod,
      finalAmount: calculatedTotal,
      additionalProductAmount: productAmount > 0 ? productAmount : undefined,
      productDescription: productNote.trim() || undefined,
      tipAmount: tipAmount > 0 ? tipAmount : undefined,
    });
    onClose();
  };

  const methods: { id: PaymentMethod; label: string; icon: React.ReactNode; color: string }[] = [
    {
      id: 'PIX',
      label: 'PIX Instantâneo',
      icon: <QrCode className="h-5 w-5 text-emerald-600" />,
      color: 'border-emerald-400 bg-emerald-50 text-emerald-900',
    },
    {
      id: 'CREDITO',
      label: 'Cartão de Crédito',
      icon: <CreditCard className="h-5 w-5 text-blue-600" />,
      color: 'border-blue-400 bg-blue-50 text-blue-900',
    },
    {
      id: 'DEBITO',
      label: 'Cartão de Débito',
      icon: <CreditCard className="h-5 w-5 text-teal-600" />,
      color: 'border-teal-400 bg-teal-50 text-teal-900',
    },
    {
      id: 'DINHEIRO',
      label: 'Dinheiro em Espécie',
      icon: <Banknote className="h-5 w-5 text-amber-600" />,
      color: 'border-amber-400 bg-amber-50 text-amber-900',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
            <DollarSign className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Fechamento de Atendimento & Caixa</h2>
            <p className="text-xs text-slate-500">
              Registre a forma de pagamento para lançar a receita contábil no livro-caixa.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 mb-5 text-xs tabular-nums">
          <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
            <span className="text-slate-500">Cliente:</span>
            <span className="font-bold text-slate-900">{appointment.clientName}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]">
            <span className="text-slate-500">Serviço:</span>
            <span className="font-semibold text-slate-800">{appointment.serviceName} ({appointment.serviceDuration} min)</span>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-slate-500">Valor Base da Tabela:</span>
            <span className="font-extrabold text-slate-900">{formatBRL(baseServicePrice)}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Selecione o Meio de Pagamento <span className="text-emerald-600">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {methods.map((m) => {
                const isSelected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    id={`method-btn-${m.id}`}
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                      isSelected
                        ? `${m.color} shadow-2xs font-bold`
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:border-slate-300 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <div className="shrink-0">{m.icon}</div>
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 tabular-nums">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Tag className="h-3 w-3 text-slate-400" />
                <span>Desconto (R$)</span>
              </label>
              <input
                type="number"
                min="0"
                step="5"
                max={baseServicePrice}
                placeholder="0,00"
                value={discountAmount || ''}
                onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <ShoppingBag className="h-3 w-3 text-slate-400" />
                <span>Produto Home Care (R$)</span>
              </label>
              <input
                type="number"
                min="0"
                step="5"
                placeholder="0,00"
                value={productAmount || ''}
                onChange={(e) => setProductAmount(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-500" />
                <span>Gorjeta (100% Prof.)</span>
              </label>
              <input
                type="number"
                min="0"
                step="5"
                placeholder="0,00"
                value={tipAmount || ''}
                onChange={(e) => setTipAmount(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {productAmount > 0 && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Descrição do produto adicional:
              </label>
              <input
                type="text"
                placeholder="Ex: Sérum facial home care ou kit pós-atendimento"
                value={productNote}
                onChange={(e) => setProductNote(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {assignedProf && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between text-xs tabular-nums">
              <div className="text-slate-600">
                <span>Repasse de comissão para </span>
                <strong className="text-slate-900">{assignedProf.name}</strong>
                <span className="text-[10px] text-slate-500 block">
                  {serviceRate}% serviço • {productRate}% produto • 100% gorjeta
                </span>
              </div>
              <span className="font-mono font-bold text-amber-700">
                {formatBRL(estimatedCommission)}
              </span>
            </div>
          )}

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center justify-between tabular-nums">
            <div>
              <span className="text-xs text-emerald-900 font-bold block">Valor Líquido a Receber:</span>
              <span className="text-[11px] text-emerald-700">Lançamento automático no fluxo de caixa</span>
            </div>
            <span className="text-xl font-extrabold text-emerald-700">
              {formatBRL(calculatedTotal)}
            </span>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              id="btn-confirm-checkout"
              style={{ backgroundColor: primaryColor }}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white hover:opacity-95 shadow-sm transition-all cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Concluir & Baixar no Caixa</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
