import React, { useState, useMemo, useEffect } from 'react';
import {
  UserProfile,
  ServiceItem,
  BusinessHour,
  ScheduleBlock,
  Appointment,
  Professional,
  SavedClientInfo,
} from '../../types';
import { StorageService } from '../../lib/storage';
import { calculateAvailableSlots } from '../../lib/availability';
import { formatBRL, formatDateBR, createAppointmentRequestWhatsAppLink } from '../../lib/whatsapp';
import { PrivacyPolicyModal } from '../common/PrivacyPolicyModal';
import {
  Clock,
  Sparkles,
  MapPin,
  ChevronRight,
  CheckCircle2,
  MessageCircle,
  AlertCircle,
  User,
  Phone,
  FileText,
  ShieldCheck,
  Users,
  Check,
} from 'lucide-react';

interface PublicBookingViewProps {
  profile: UserProfile;
  services: ServiceItem[];
  businessHours: BusinessHour[];
  scheduleBlocks: ScheduleBlock[];
  appointments: Appointment[];
  professionals: Professional[];
  onBookAppointment: (appointmentData: Omit<Appointment, 'id' | 'createdAt'>) => Appointment;
  onGoToDashboard?: () => void;
  isMobilePreviewWrapper?: boolean;
}

export const PublicBookingView: React.FC<PublicBookingViewProps> = ({
  profile,
  services,
  businessHours,
  scheduleBlocks,
  appointments,
  professionals,
  onBookAppointment,
  onGoToDashboard,
  isMobilePreviewWrapper = false,
}) => {
  // Active Services
  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);

  // Step 1: Profissional (carrossel horizontal com "Qualquer disponível")
  // Step 2: Serviço (cards com duração e preço)
  // Step 3: Data & Horário (faixa de dias + grade de slots livres de src/lib/availability.ts)
  // Step 4: Seus Dados & LGPD (Nome, WhatsApp e aceite LGPD obrigatórios antes do submit)
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>('ANY');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(() => activeServices[0] || null);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [selectedSlot, setSelectedSlot] = useState<{
    startTime: string;
    endTime: string;
    availableProfessionalIds?: string[];
  } | null>(null);

  // Form fields
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [nameError, setNameError] = useState('');
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(null);

  // LGPD & Data Protection States
  const [lgpdConsent, setLgpdConsent] = useState(true);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [lgpdError, setLgpdError] = useState('');

  // Auto-fill memory for returning clients
  const [savedClient, setSavedClient] = useState<SavedClientInfo | null>(null);
  const [autoFillNotification, setAutoFillNotification] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedService && activeServices.length > 0) {
      setSelectedService(activeServices[0]);
    }
  }, [activeServices, selectedService]);

  useEffect(() => {
    const existing = StorageService.getSavedClient();
    if (existing && existing.name && existing.phone) {
      setSavedClient(existing);
      setClientName(existing.name);

      const digits = existing.phone.replace(/\D/g, '');
      let formatted = existing.phone;
      if (digits.length === 11) {
        formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
      } else if (digits.length === 10) {
        formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
      }
      setClientPhone(formatted);

      if (existing.email) setClientEmail(existing.email);
      if (existing.notes) setClientNotes(existing.notes);

      setAutoFillNotification(
        `Dados preenchidos com base no seu último agendamento (${existing.name}).`
      );
    }
  }, []);

  // Active professionals
  const activeProfessionals = useMemo(
    () => professionals.filter((p) => p.isActive),
    [professionals]
  );

  // Filter services eligible for the chosen professional
  const eligibleServices = useMemo(() => {
    if (selectedProfessionalId === 'ANY') return activeServices;
    const prof = activeProfessionals.find((p) => p.id === selectedProfessionalId);
    if (!prof || prof.services.includes('*') || prof.services.length === 0) {
      return activeServices;
    }
    const filtered = activeServices.filter((s) => prof.services.includes(s.id));
    return filtered.length > 0 ? filtered : activeServices;
  }, [activeServices, activeProfessionals, selectedProfessionalId]);

  // Filter professionals eligible for the chosen service (for availability calculation)
  const eligibleProfessionals = useMemo(() => {
    if (!selectedService) return activeProfessionals;
    return activeProfessionals.filter((p) => {
      if (p.services.includes('*') || p.services.length === 0) return true;
      return p.services.includes(selectedService.id);
    });
  }, [activeProfessionals, selectedService]);

  const chosenProfessional = useMemo(() => {
    if (selectedProfessionalId === 'ANY') return null;
    return professionals.find((p) => p.id === selectedProfessionalId) || null;
  }, [selectedProfessionalId, professionals]);

  // Available dates (today + next 14 days)
  const dateOptions = useMemo(() => {
    const list = [];
    const base = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const dayOfWeek = d.getDay();
      const bh = businessHours.find((b) => b.dayOfWeek === dayOfWeek);
      const isWorkingDay = bh ? bh.isOpen : false;

      const dayName = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
      const dayNum = d.getDate();
      const monthName = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

      list.push({
        iso,
        dayName: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : dayName,
        dayNum,
        monthName,
        isWorkingDay,
      });
    }
    return list;
  }, [businessHours]);

  // Compute available slots for selected date & service & professional
  const slots = useMemo(() => {
    if (!selectedService || !selectedDate) return [];
    return calculateAvailableSlots(
      selectedDate,
      selectedService.durationMinutes,
      businessHours,
      scheduleBlocks,
      appointments,
      30,
      selectedProfessionalId,
      eligibleProfessionals
    );
  }, [
    selectedDate,
    selectedService,
    businessHours,
    scheduleBlocks,
    appointments,
    selectedProfessionalId,
    eligibleProfessionals,
  ]);

  const availableSlotsOnly = useMemo(() => {
    return slots.filter((s) => s.available);
  }, [slots]);

  // Current active step indicator (1..4)
  const currentStepNumber = useMemo(() => {
    if (!selectedService) return 2;
    if (!selectedSlot) return 3;
    return 4;
  }, [selectedService, selectedSlot]);

  // Phone input mask for Brazilian standard (11) 99999-9999
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 11) val = val.slice(0, 11);

    if (val.length <= 10) {
      val = val.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else {
      val = val.replace(/^(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
    }
    setClientPhone(val);
    setPhoneError('');

    const digits = val.replace(/\D/g, '');
    if (digits.length >= 10) {
      const match = StorageService.findClientByPhone(digits);
      if (match) {
        if (!clientName || clientName === match.name) {
          setClientName(match.name);
          if (match.email && !clientEmail) setClientEmail(match.email);
          if (match.notes && !clientNotes) setClientNotes(match.notes);
          setAutoFillNotification(
            `Cliente reconhecido: ${match.name}! Dados preenchidos automaticamente.`
          );
        }
      }
    }
  };

  const handleClearAutoFill = () => {
    setClientName('');
    setClientPhone('');
    setClientEmail('');
    setClientNotes('');
    setAutoFillNotification(null);
  };

  const handleSubmitBooking = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedService || !selectedSlot) return;

    if (!clientName.trim()) {
      setNameError('Por favor, informe seu nome completo.');
      const el = document.getElementById('booking-client-name-input');
      el?.focus();
      return;
    }
    setNameError('');

    const rawPhone = clientPhone.replace(/\D/g, '');
    if (rawPhone.length < 10) {
      setPhoneError('Por favor, informe um WhatsApp válido com DDD (ex: 11 99999-0000).');
      const el = document.getElementById('booking-client-phone-input');
      el?.focus();
      return;
    }
    setPhoneError('');

    if (!lgpdConsent) {
      setLgpdError('É necessário aceitar os termos da LGPD e Política de Privacidade para agendar.');
      return;
    }
    setLgpdError('');

    // Determine assigned professional
    let assignedProfId: string | undefined = undefined;
    let assignedProfName: string | undefined = undefined;

    if (selectedProfessionalId !== 'ANY') {
      const found = professionals.find((p) => p.id === selectedProfessionalId);
      if (found) {
        assignedProfId = found.id;
        assignedProfName = found.name;
      }
    } else if (
      selectedSlot.availableProfessionalIds &&
      selectedSlot.availableProfessionalIds.length > 0
    ) {
      const firstId = selectedSlot.availableProfessionalIds[0];
      const found = professionals.find((p) => p.id === firstId);
      if (found) {
        assignedProfId = found.id;
        assignedProfName = found.name;
      }
    } else if (eligibleProfessionals.length > 0) {
      assignedProfId = eligibleProfessionals[0].id;
      assignedProfName = eligibleProfessionals[0].name;
    }

    const app = onBookAppointment({
      salonId: profile.id,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim() || undefined,
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      serviceDuration: selectedService.durationMinutes,
      servicePrice: selectedService.price,
      professionalId: assignedProfId,
      professionalName: assignedProfName,
      date: selectedDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      status: 'PENDENTE',
      notes: clientNotes.trim() || undefined,
      lgpdConsent: true,
      lgpdConsentAt: new Date().toISOString(),
      isAnonymized: false,
    });

    setCreatedAppointment(app);

    if (rememberDevice) {
      try {
        const saved = StorageService.saveClientProfile({
          name: clientName.trim(),
          phone: clientPhone.trim(),
          email: clientEmail.trim() || undefined,
          notes: clientNotes.trim() || undefined,
          salonId: profile.id,
        });
        setSavedClient(saved);
      } catch {
        // ignore
      }
    } else {
      StorageService.clearSavedClient();
      setSavedClient(null);
    }
  };

  const handleResetBooking = () => {
    setSelectedSlot(null);
    setCreatedAppointment(null);

    const existing = StorageService.getSavedClient();
    if (!existing) {
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setClientNotes('');
      setAutoFillNotification(null);
    }
  };

  const primaryBrandColor = profile.primaryColor || '#10b981';

  // CONFIRMATION & RECEIPT VIEW AFTER SUBMIT
  if (createdAppointment) {
    return (
      <div className={`w-full max-w-xl mx-auto ${isMobilePreviewWrapper ? 'p-3' : 'p-4 sm:p-6'} space-y-5`}>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-600 mb-3">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <span className="inline-block rounded-full bg-amber-50 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-800 mb-2">
            Status: SOLICITAÇÃO PENDENTE
          </span>

          <h2 className="text-lg font-extrabold text-slate-900">
            Agendamento Recebido com Sucesso!
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto mt-1 leading-relaxed">
            Obrigado(a), <strong>{createdAppointment.clientName}</strong>! Sua solicitação foi registrada na agenda de{' '}
            <strong>{profile.businessName}</strong> e está na fila de confirmação.
          </p>

          {/* Receipt card */}
          <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-left text-xs space-y-2 tabular-nums">
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-slate-500">Serviço:</span>
              <span className="font-bold text-slate-900">{createdAppointment.serviceName}</span>
            </div>
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-slate-500">Profissional:</span>
              <span className="font-bold" style={{ color: primaryBrandColor }}>
                {createdAppointment.professionalName || 'Qualquer disponível'}
              </span>
            </div>
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-slate-500">Data & Horário:</span>
              <span className="font-bold text-slate-900">
                {formatDateBR(createdAppointment.date)} às {createdAppointment.startTime}
              </span>
            </div>
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-slate-500">Duração:</span>
              <span className="text-slate-700">{createdAppointment.serviceDuration} minutos</span>
            </div>
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-slate-500">Valor Estimado:</span>
              <span className="font-extrabold text-slate-900">
                {formatBRL(createdAppointment.servicePrice)}
              </span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500">Unidade:</span>
              <span className="text-slate-700 text-right truncate max-w-[200px]">
                {profile.address} • {profile.city}
              </span>
            </div>
          </div>

          {/* WhatsApp notification CTA */}
          <div className="mt-5 space-y-2.5">
            <a
              id="btn-whatsapp-notify-pro"
              href={createAppointmentRequestWhatsAppLink(createdAppointment, profile)}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm transition-all"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Avisar Profissional no WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              Realizar outro agendamento
            </button>
          </div>
        </div>

        {onGoToDashboard && (
          <div className="text-center">
            <button
              type="button"
              onClick={onGoToDashboard}
              style={{ color: primaryBrandColor }}
              className="text-xs hover:underline inline-flex items-center gap-1 font-bold cursor-pointer"
            >
              <span>Acessar Painel Administrativo para aprovar este agendamento</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full max-w-xl mx-auto flex flex-col min-h-full ${isMobilePreviewWrapper ? 'px-3 pt-2 pb-0' : 'p-4 sm:p-6'}`}>
      {/* COMPACT SALON HEADER (Starts directly here - no redundant "Select Slot" / "256-bit" topbar) */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs mb-4">
        <div className="flex items-center gap-3.5">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.businessName}
              className="h-13 w-13 shrink-0 rounded-2xl object-cover border-2 shadow-2xs"
              style={{ borderColor: primaryBrandColor }}
            />
          ) : (
            <div
              className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border font-bold text-lg"
              style={{
                backgroundColor: `${primaryBrandColor}15`,
                borderColor: `${primaryBrandColor}35`,
                color: primaryBrandColor,
              }}
            >
              <Sparkles className="h-6 w-6" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-base font-extrabold text-slate-900 tracking-tight truncate">
                {profile.businessName}
              </h1>
              <span
                className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: `${primaryBrandColor}15`,
                  borderColor: `${primaryBrandColor}35`,
                  color: primaryBrandColor,
                }}
              >
                Aberto
              </span>
            </div>
            <p className="text-xs text-slate-600 font-medium truncate">
              {profile.businessType || profile.profession}
            </p>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
              <MapPin className="h-3 w-3 shrink-0" style={{ color: primaryBrandColor }} />
              <span className="truncate">
                {profile.address} • {profile.city}
              </span>
            </div>
          </div>
        </div>

        {/* ALIGNED 4-STEP STEPPER: 1. Profissional -> 2. Serviço -> 3. Data & Horário -> 4. Seus Dados & LGPD */}
        <div className="mt-4 pt-3 border-t border-[#E2E8F0] grid grid-cols-4 gap-1 text-[10px] font-bold">
          {[
            { num: 1, label: '1. Profissional' },
            { num: 2, label: '2. Serviço' },
            { num: 3, label: '3. Data & Hora' },
            { num: 4, label: '4. Dados & LGPD' },
          ].map((st) => {
            const isActive = currentStepNumber >= st.num;
            return (
              <div
                key={st.num}
                className="flex flex-col items-center text-center gap-1"
              >
                <div
                  className="h-1.5 w-full rounded-full transition-all"
                  style={{
                    backgroundColor: isActive ? primaryBrandColor : '#E2E8F0',
                  }}
                />
                <span className={isActive ? 'text-slate-900' : 'text-slate-400'}>
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* MAIN BOOKING FLOW SECTIONS */}
      <form onSubmit={handleSubmitBooking} className="space-y-5 pb-6">
        {/* =========================================================
           ETAPA 1: PROFISSIONAL (Carrossel horizontal com "Qualquer disponível")
           ========================================================= */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white font-bold"
                style={{ backgroundColor: primaryBrandColor }}
              >
                1
              </span>
              <span>Escolha o Profissional</span>
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">
              {chosenProfessional ? chosenProfessional.name : 'Qualquer disponível'}
            </span>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 scrollbar-none">
            {/* Option: Qualquer disponível */}
            <button
              type="button"
              onClick={() => {
                setSelectedProfessionalId('ANY');
                setSelectedSlot(null);
              }}
              style={
                selectedProfessionalId === 'ANY'
                  ? {
                      borderColor: primaryBrandColor,
                      backgroundColor: `${primaryBrandColor}10`,
                    }
                  : undefined
              }
              className={`flex flex-col items-center justify-center min-w-[112px] rounded-xl border p-3 text-center transition-all shrink-0 cursor-pointer ${
                selectedProfessionalId === 'ANY'
                  ? 'shadow-2xs font-bold'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9]'
              }`}
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full border mb-2"
                style={{
                  backgroundColor: `${primaryBrandColor}15`,
                  borderColor: `${primaryBrandColor}40`,
                  color: primaryBrandColor,
                }}
              >
                <Users className="h-5 w-5" />
              </div>
              <span className="text-xs font-bold text-slate-900 leading-tight">
                Qualquer disponível
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5">Mais horários</span>
            </button>

            {/* Specific Professionals */}
            {activeProfessionals.map((prof) => {
              const isSelected = selectedProfessionalId === prof.id;
              const initials = prof.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <button
                  key={prof.id}
                  id={`prof-card-${prof.id}`}
                  type="button"
                  onClick={() => {
                    setSelectedProfessionalId(prof.id);
                    setSelectedSlot(null);
                  }}
                  style={
                    isSelected
                      ? {
                          borderColor: primaryBrandColor,
                          backgroundColor: `${primaryBrandColor}10`,
                        }
                      : undefined
                  }
                  className={`flex flex-col items-center justify-center min-w-[112px] rounded-xl border p-3 text-center transition-all shrink-0 cursor-pointer ${
                    isSelected
                      ? 'shadow-2xs font-bold'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {prof.avatarUrl ? (
                    <img
                      src={prof.avatarUrl}
                      alt={prof.name}
                      className="h-11 w-11 rounded-full object-cover border-2 mb-2"
                      style={{ borderColor: prof.color || primaryBrandColor }}
                    />
                  ) : (
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full font-bold text-xs border-2 mb-2"
                      style={{
                        backgroundColor: `${prof.color || primaryBrandColor}15`,
                        borderColor: prof.color || primaryBrandColor,
                        color: prof.color || primaryBrandColor,
                      }}
                    >
                      {initials}
                    </div>
                  )}
                  <span className="text-xs font-bold text-slate-900 truncate max-w-[96px]">
                    {prof.name}
                  </span>
                  <span className="text-[10px] text-slate-500 truncate max-w-[96px] mt-0.5">
                    {prof.role}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* =========================================================
           ETAPA 2: SERVIÇO (Cards com duração e preço)
           ========================================================= */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white font-bold"
                style={{ backgroundColor: primaryBrandColor }}
              >
                2
              </span>
              <span>Selecione o Serviço</span>
            </h2>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {eligibleServices.length} opções
            </span>
          </div>

          <div className="space-y-2.5">
            {eligibleServices.map((service) => {
              const isSelected = selectedService?.id === service.id;
              return (
                <div
                  key={service.id}
                  id={`service-card-${service.id}`}
                  onClick={() => {
                    setSelectedService(service);
                    setSelectedSlot(null);
                  }}
                  style={
                    isSelected
                      ? {
                          borderColor: primaryBrandColor,
                          backgroundColor: `${primaryBrandColor}08`,
                        }
                      : undefined
                  }
                  className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                    isSelected
                      ? 'shadow-2xs'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-600 border border-[#E2E8F0]">
                          {service.category}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-500 tabular-nums">
                          <Clock className="h-3 w-3" style={{ color: primaryBrandColor }} />
                          <span>{service.durationMinutes} min</span>
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                        {service.name}
                      </h3>
                      {service.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                          {service.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end justify-between self-stretch shrink-0">
                      <span
                        className="text-sm font-extrabold tabular-nums"
                        style={{ color: isSelected ? primaryBrandColor : '#0F172A' }}
                      >
                        {formatBRL(service.price)}
                      </span>
                      <div
                        className={`mt-2 flex h-5 w-5 items-center justify-center rounded-full border ${
                          isSelected ? 'border-transparent text-white' : 'border-slate-300 bg-white'
                        }`}
                        style={isSelected ? { backgroundColor: primaryBrandColor } : undefined}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =========================================================
           ETAPA 3: DATA & HORÁRIO (Faixa de dias + Grade de slots de availability.ts)
           ========================================================= */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white font-bold"
                style={{ backgroundColor: primaryBrandColor }}
              >
                3
              </span>
              <span>Data & Horário</span>
            </h2>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {formatDateBR(selectedDate)}
            </span>
          </div>

          {/* Horizontal Day Strip */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {dateOptions.map((opt) => {
              const isSelected = selectedDate === opt.iso;
              return (
                <button
                  key={opt.iso}
                  type="button"
                  disabled={!opt.isWorkingDay}
                  onClick={() => {
                    setSelectedDate(opt.iso);
                    setSelectedSlot(null);
                  }}
                  style={
                    isSelected
                      ? {
                          borderColor: primaryBrandColor,
                          backgroundColor: primaryBrandColor,
                          color: '#ffffff',
                        }
                      : undefined
                  }
                  className={`flex flex-col items-center justify-center min-w-[64px] rounded-xl p-2 border transition-all text-center shrink-0 tabular-nums ${
                    isSelected
                      ? 'shadow-xs font-bold'
                      : opt.isWorkingDay
                      ? 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-[#F1F5F9] cursor-pointer'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-300 cursor-not-allowed opacity-60'
                  }`}
                >
                  <span className="text-[10px] uppercase font-bold tracking-wider">
                    {opt.dayName}
                  </span>
                  <span className="text-base font-extrabold my-0.5">{opt.dayNum}</span>
                  <span className={`text-[9px] capitalize ${isSelected ? 'text-white/90' : 'text-slate-400'}`}>
                    {opt.isWorkingDay ? opt.monthName : 'Fechado'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Available Time Slots Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-600">
                Horários livres:
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {availableSlotsOnly.length} disponíveis
              </span>
            </div>

            {availableSlotsOnly.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center">
                <AlertCircle className="mx-auto h-6 w-6 text-amber-500 mb-1.5" />
                <p className="text-xs font-bold text-slate-800">Não há horários vagos nesta data</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Selecione outro dia acima ou troque para "Qualquer disponível".
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {slots.map((slot) => {
                  const isSelected = selectedSlot?.startTime === slot.startTime;
                  if (!slot.available) {
                    return (
                      <div
                        key={slot.startTime}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]/60 py-2 px-2 text-center text-xs text-slate-300 cursor-not-allowed line-through select-none tabular-nums"
                      >
                        {slot.startTime}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      id={`slot-btn-${slot.startTime.replace(':', '')}`}
                      onClick={() => setSelectedSlot(slot)}
                      style={
                        isSelected
                          ? {
                              backgroundColor: primaryBrandColor,
                              borderColor: primaryBrandColor,
                              color: '#ffffff',
                            }
                          : undefined
                      }
                      className={`flex flex-col items-center justify-center rounded-xl border py-2 px-2 text-xs font-bold transition-all cursor-pointer tabular-nums ${
                        isSelected
                          ? 'shadow-xs'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-800 hover:bg-[#F1F5F9] hover:border-slate-300'
                      }`}
                    >
                      <span>{slot.startTime}</span>
                      <span className={`text-[9px] font-normal ${isSelected ? 'text-white/90' : 'text-slate-400'}`}>
                        até {slot.endTime}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* =========================================================
           ETAPA 4: SEUS DADOS & LGPD (Obrigatórios antes do submit)
           ========================================================= */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white font-bold"
                style={{ backgroundColor: primaryBrandColor }}
              >
                4
              </span>
              <span>Seus Dados & LGPD</span>
            </h2>
            {savedClient && (
              <button
                type="button"
                onClick={handleClearAutoFill}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
              >
                Limpar autopreenchimento
              </button>
            )}
          </div>

          {autoFillNotification && (
            <div
              className="rounded-xl border p-2.5 flex items-center gap-2 text-xs"
              style={{
                backgroundColor: `${primaryBrandColor}10`,
                borderColor: `${primaryBrandColor}30`,
                color: '#0F172A',
              }}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: primaryBrandColor }} />
              <span className="text-[11px] font-medium">{autoFillNotification}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome Completo <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="booking-client-name-input"
                  type="text"
                  required
                  placeholder="Ex: Cliente Teste"
                  value={clientName}
                  onChange={(e) => {
                    setClientName(e.target.value);
                    setNameError('');
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>
              {nameError && <p className="text-[11px] text-rose-600 mt-1 font-medium">{nameError}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp com DDD <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="booking-client-phone-input"
                  type="tel"
                  required
                  placeholder="(11) 99999-0000"
                  value={clientPhone}
                  onChange={handlePhoneChange}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                />
              </div>
              {phoneError && <p className="text-[11px] text-rose-600 mt-1 font-medium">{phoneError}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observações ou alergias (opcional)
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Alguma preferência ou observação para a equipe?"
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Mandatory LGPD Consent Box */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <input
                id="lgpd-consent-checkbox"
                type="checkbox"
                checked={lgpdConsent}
                onChange={(e) => {
                  setLgpdConsent(e.target.checked);
                  if (e.target.checked) setLgpdError('');
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <label htmlFor="lgpd-consent-checkbox" className="text-[11px] text-slate-600 leading-relaxed cursor-pointer select-none">
                Autorizo o uso dos meus dados para reserva de horário e envio de confirmação/lembretes via WhatsApp conforme a{' '}
                <button
                  type="button"
                  onClick={() => setIsPrivacyModalOpen(true)}
                  className="font-bold text-slate-900 hover:underline inline-flex items-center gap-0.5"
                >
                  <span>Política de Privacidade (LGPD)</span>
                  <ShieldCheck className="h-3 w-3 inline text-emerald-600" />
                </button>
                .
              </label>
            </div>

            {lgpdError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-2 text-[11px] text-rose-700 flex items-center gap-1.5 font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{lgpdError}</span>
              </div>
            )}

            <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px]">
              <label className="flex items-center gap-2 text-slate-500 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                />
                <span>Lembrar meus dados neste aparelho</span>
              </label>
            </div>
          </div>
        </section>

        {/* STICKY BOTTOM BAR: Dynamic Summary (date, time, professional, value) + Solicitar Agendamento CTA */}
        <div className="sticky bottom-0 z-30 -mx-3 sm:mx-0 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md p-3.5 sm:rounded-2xl sm:border shadow-lg">
          <div className="flex items-center justify-between gap-3 mb-2.5 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">
                {selectedService ? selectedService.name : 'Selecione um serviço'}
              </p>
              <p className="text-[11px] text-slate-500 truncate tabular-nums">
                {selectedSlot
                  ? `${formatDateBR(selectedDate).slice(0, 5)} às ${selectedSlot.startTime}`
                  : 'Escolha um horário livre'}{' '}
                • {chosenProfessional ? chosenProfessional.name : 'Qualquer disponível'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total</span>
              <span className="text-base font-extrabold text-slate-900 tabular-nums">
                {selectedService ? formatBRL(selectedService.price) : 'R$ 0,00'}
              </span>
            </div>
          </div>

          <button
            id="btn-submit-booking"
            type="submit"
            disabled={!selectedService || !selectedSlot}
            style={
              selectedService && selectedSlot
                ? { backgroundColor: primaryBrandColor }
                : undefined
            }
            className={`w-full rounded-xl py-3 text-xs font-extrabold transition-all ${
              selectedService && selectedSlot
                ? 'text-white shadow-sm hover:opacity-95 cursor-pointer'
                : 'bg-[#F1F5F9] text-slate-400 cursor-not-allowed'
            }`}
          >
            Solicitar Agendamento
          </button>
        </div>
      </form>

      {/* Privacy Policy Modal */}
      <PrivacyPolicyModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        profile={profile}
      />
    </div>
  );
};
