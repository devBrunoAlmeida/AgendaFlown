import React, { useState, useMemo, useEffect } from 'react';
import {
  Appointment,
  AppointmentStatus,
  ServiceItem,
  UserProfile,
  Professional,
  UserAccount,
  BusinessHour,
  ScheduleBlock,
  WhatsAppConnectionStatus,
} from '../../types';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';
import { calculateAvailableSlots } from '../../lib/availability';
import {
  formatBRL,
  formatDateBR,
  formatDisplayPhone,
  createAppointmentApprovedWhatsAppLink,
  createAppointmentReminderWhatsAppLink,
  createAppointmentRejectedWhatsAppLink,
} from '../../lib/whatsapp';
import {
  Calendar as CalendarIcon,
  Clock,
  Check,
  X,
  MessageCircle,
  Plus,
  Search,
  AlertCircle,
  CheckCircle,
  CreditCard,
  User,
  Phone,
  Users,
  ShieldCheck,
  Lock,
  UserX,
  LayoutList,
  Columns3,
  CalendarClock,
  TrendingUp,
  Zap,
  RefreshCw,
} from 'lucide-react';

interface AppointmentsManagerProps {
  appointments: Appointment[];
  services: ServiceItem[];
  professionals: Professional[];
  profile: UserProfile;
  currentUser?: UserAccount | null;
  businessHours?: BusinessHour[];
  scheduleBlocks?: ScheduleBlock[];
  onUpdateStatus: (appointmentId: string, newStatus: AppointmentStatus) => void;
  onOpenCheckout: (appointment: Appointment) => void;
  onAddManualAppointment: (data: Omit<Appointment, 'id' | 'createdAt'>) => void;
  onRefreshAppointments?: () => void;
  onGenerateDemoAppointments?: () => void;
}

export const AppointmentsManager: React.FC<AppointmentsManagerProps> = ({
  appointments,
  services,
  professionals,
  profile,
  currentUser,
  businessHours = [],
  scheduleBlocks = [],
  onUpdateStatus,
  onOpenCheckout,
  onAddManualAppointment,
  onRefreshAppointments,
  onGenerateDemoAppointments,
}) => {
  const isProfessional = currentUser?.role === 'PROFISSIONAL';
  const myProfessional = useMemo(() => {
    if (!isProfessional) return null;
    return (
      professionals.find(
        (p) =>
          p.id === currentUser?.professionalId ||
          (p.email && currentUser?.email && p.email.toLowerCase() === currentUser.email.toLowerCase())
      ) || null
    );
  }, [isProfessional, currentUser, professionals]);

  const [statusFilter, setStatusFilter] = useState<'ALL' | AppointmentStatus>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'TOMORROW' | 'WEEK'>('ALL');
  const [professionalFilter, setProfessionalFilter] = useState<string>(() => {
    return myProfessional ? myProfessional.id : 'ALL';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'LISTA' | 'KANBAN' | 'TIMELINE'>('LISTA');

  // Real WhatsApp instance status (Evolution API v2 / wa.me fallback)
  const [waStatus, setWaStatus] = useState<WhatsAppConnectionStatus | null>(null);
  const [isCheckingWa, setIsCheckingWa] = useState(false);

  const checkWhatsAppStatus = async () => {
    if (isProfessional) return;
    setIsCheckingWa(true);
    try {
      const status = await ApiService.getWhatsAppStatus(profile?.id, false);
      setWaStatus(status);
    } catch {
      // fallback state
    } finally {
      setIsCheckingWa(false);
    }
  };

  useEffect(() => {
    if (!isProfessional) {
      checkWhatsAppStatus();
    }
  }, [profile?.id, isProfessional]);

  // Auto-focus on logged-in professional's appointments
  useEffect(() => {
    if (isProfessional && myProfessional) {
      setProfessionalFilter(myProfessional.id);
      setManualProfessionalId(myProfessional.id);
    }
  }, [isProfessional, myProfessional]);

  // Modal states
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [rejectingApp, setRejectingApp] = useState<Appointment | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // LGPD Anonymization Modal state
  const [anonymizingApp, setAnonymizingApp] = useState<Appointment | null>(null);
  const [isAnonymizingLoading, setIsAnonymizingLoading] = useState(false);
  const [anonymizeSuccessMsg, setAnonymizeSuccessMsg] = useState<string | null>(null);

  // Manual form state
  const [manualClientName, setManualClientName] = useState('');
  const [manualClientPhone, setManualClientPhone] = useState('');
  const [manualServiceId, setManualServiceId] = useState(services[0]?.id || '');
  const [manualProfessionalId, setManualProfessionalId] = useState(professionals[0]?.id || '');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualStartTime, setManualStartTime] = useState('10:00');
  const [manualNotes, setManualNotes] = useState('');
  const [recognizedManualClient, setRecognizedManualClient] = useState<string | null>(null);

  const primaryColor = profile.primaryColor || '#10b981';

  const handleManualPhoneChange = (val: string) => {
    setManualClientPhone(val);
    const digits = val.replace(/\D/g, '');
    if (digits.length >= 10) {
      const match = StorageService.findClientByPhone(digits);
      if (match) {
        if (!manualClientName) setManualClientName(match.name);
        if (match.notes && !manualNotes) setManualNotes(match.notes);
        setRecognizedManualClient(match.name);
      } else {
        setRecognizedManualClient(null);
      }
    } else {
      setRecognizedManualClient(null);
    }
  };

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);
  const [timelineDate, setTimelineDate] = useState<string>(todayStr);

  // Filtered appointments
  const filteredAppointments = useMemo(() => {
    return appointments
      .filter((app) => {
        if (statusFilter !== 'ALL' && app.status !== statusFilter) {
          return false;
        }
        if (professionalFilter !== 'ALL' && app.professionalId !== professionalFilter) {
          return false;
        }
        if (dateFilter === 'TODAY' && app.date !== todayStr) return false;
        if (dateFilter === 'TOMORROW' && app.date !== tomorrowStr) return false;
        if (dateFilter === 'WEEK') {
          const appDate = new Date(app.date);
          const now = new Date();
          const diffDays = (appDate.getTime() - now.getTime()) / (1000 * 3600 * 24);
          if (diffDays < -1 || diffDays > 7) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = app.clientName.toLowerCase().includes(q);
          const matchPhone = app.clientPhone.includes(q);
          const matchService = app.serviceName.toLowerCase().includes(q);
          const matchProf = app.professionalName?.toLowerCase().includes(q);
          if (!matchName && !matchPhone && !matchService && !matchProf) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'PENDENTE' && b.status !== 'PENDENTE') return -1;
        if (b.status === 'PENDENTE' && a.status !== 'PENDENTE') return 1;
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.startTime.localeCompare(b.startTime);
      });
  }, [appointments, statusFilter, dateFilter, professionalFilter, searchQuery, todayStr, tomorrowStr]);

  // Counts & Dynamic KPIs
  const counts = useMemo(() => {
    const p = appointments.filter((a) => a.status === 'PENDENTE').length;
    const c = appointments.filter((a) => a.status === 'CONFIRMADO').length;
    const done = appointments.filter((a) => a.status === 'CONCLUIDO').length;
    const cancelled = appointments.filter((a) => a.status === 'CANCELADO').length;
    const todayApps = appointments.filter(
      (a) => a.date === todayStr && a.status !== 'CANCELADO'
    );
    const revenueProjected = appointments
      .filter((a) => a.status === 'CONFIRMADO' || a.status === 'CONCLUIDO')
      .reduce((acc, a) => acc + (a.finalAmount ?? a.servicePrice ?? 0), 0);
    const revenueCompleted = appointments
      .filter((a) => a.status === 'CONCLUIDO')
      .reduce((acc, a) => acc + (a.finalAmount ?? a.servicePrice ?? 0), 0);
    return {
      pending: p,
      confirmed: c,
      completed: done,
      cancelled,
      total: appointments.length,
      todayCount: todayApps.length,
      revenueProjected,
      revenueCompleted,
    };
  }, [appointments, todayStr]);

  // Available free slots today for quick 1-click booking in the side Radar panel
  const freeSlotsToday = useMemo<string[]>(() => {
    const effectiveHours =
      businessHours.length > 0 ? businessHours : StorageService.getBusinessHours();
    const targetProfId =
      professionalFilter !== 'ALL' ? professionalFilter : 'ANY';
    return calculateAvailableSlots(
      timelineDate,
      45,
      effectiveHours,
      scheduleBlocks,
      appointments,
      30,
      targetProfId,
      professionals.filter((p) => p.isActive)
    )
      .filter((s) => s.available)
      .map((s) => s.startTime);
  }, [timelineDate, businessHours, scheduleBlocks, appointments, professionalFilter, professionals]);

  const handleQuickSlotClick = (slotTime: string) => {
    setManualDate(timelineDate);
    setManualStartTime(slotTime);
    if (professionalFilter !== 'ALL') {
      setManualProfessionalId(professionalFilter);
    } else if (professionals[0]?.id) {
      setManualProfessionalId(professionals[0].id);
    }
    if (!manualServiceId && services[0]?.id) {
      setManualServiceId(services[0].id);
    }
    setIsManualModalOpen(true);
  };

  // Handle Approve with 1-click: automatic Evolution API dispatch or instant wa.me fallback
  const handleApprove = (app: Appointment) => {
    onUpdateStatus(app.id, 'CONFIRMADO');
    if (!profile.whatsappConnected && !waStatus?.connected) {
      const url = createAppointmentApprovedWhatsAppLink(app, profile);
      window.open(url, '_blank');
    }
  };

  // Handle Reject: automatic Evolution API dispatch or instant wa.me fallback
  const handleConfirmReject = () => {
    if (!rejectingApp) return;
    onUpdateStatus(rejectingApp.id, 'CANCELADO');
    const url = createAppointmentRejectedWhatsAppLink(rejectingApp, profile, rejectReason.trim());
    setRejectingApp(null);
    setRejectReason('');
    if (!profile.whatsappConnected && !waStatus?.connected) {
      window.open(url, '_blank');
    }
  };

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    const service = services.find((s) => s.id === manualServiceId) || services[0];
    if (!service) return;

    const [hrs, mins] = manualStartTime.split(':').map(Number);
    const endTotalMin = hrs * 60 + mins + service.durationMinutes;
    const endHrs = Math.floor(endTotalMin / 60);
    const endMins = endTotalMin % 60;
    const endTimeStr = `${String(endHrs).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;

    const prof = professionals.find((p) => p.id === manualProfessionalId) || professionals[0];

    onAddManualAppointment({
      salonId: profile.id,
      clientName: manualClientName.trim(),
      clientPhone: manualClientPhone.trim(),
      serviceId: service.id,
      serviceName: service.name,
      serviceDuration: service.durationMinutes,
      servicePrice: service.price,
      professionalId: prof?.id,
      professionalName: prof?.name,
      date: manualDate,
      startTime: manualStartTime,
      endTime: endTimeStr,
      status: 'CONFIRMADO',
      notes: manualNotes.trim() || undefined,
    });

    setIsManualModalOpen(false);
    setManualClientName('');
    setManualClientPhone('');
    setManualNotes('');
  };

  const isWaConnected = Boolean(waStatus?.connected || profile.whatsappConnected);

  return (
    <div className="space-y-6">
      {/* Role Banner for Professional Staff */}
      {isProfessional && myProfessional && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-800 shadow-2xs">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 font-bold shrink-0">
            ✂️
          </div>
          <div>
            <span className="font-bold text-slate-900">Painel Individual de Atendimentos:</span>{' '}
            <span>
              Você está operando como <strong>{myProfessional.name}</strong> ({profile.businessName}). Exibindo sua esteira de atendimentos e clientes.
            </span>
          </div>
        </div>
      )}

      {/* Header with Title, View Switcher and SINGLE "+ Novo Agendamento" Button */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Esteira de Agendamentos & Triagem
            </h1>
            {counts.pending > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-amber-50 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                <span>{counts.pending} aguardando aprovação</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Valide solicitações dos clientes, dispare mensagens no WhatsApp e gerencie a operação diária de{' '}
            <strong className="text-slate-800">{profile.businessName}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dynamic View Switcher: Lista / Kanban / Grade Horária */}
          <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setViewMode('LISTA')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'LISTA'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" style={{ color: viewMode === 'LISTA' ? primaryColor : undefined }} />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('KANBAN')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'KANBAN'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" style={{ color: viewMode === 'KANBAN' ? primaryColor : undefined }} />
              <span>Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TIMELINE')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'TIMELINE'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" style={{ color: viewMode === 'TIMELINE' ? primaryColor : undefined }} />
              <span>Grade do Dia</span>
            </button>
          </div>

          {/* ONLY ONE "+ Novo Agendamento" button in the entire view */}
          <button
            id="btn-open-manual-appointment-modal"
            onClick={() => setIsManualModalOpen(true)}
            style={{ backgroundColor: primaryColor }}
            className="flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-all shrink-0 hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>+ Novo Agendamento</span>
          </button>
        </div>
      </div>

      {/* 4 UPPER KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setDateFilter(dateFilter === 'TODAY' ? 'ALL' : 'TODAY');
          }}
          className="text-left rounded-2xl border border-[#E2E8F0] bg-white hover:border-slate-300 p-4 shadow-2xs transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Agenda de Hoje
            </span>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: `${primaryColor}15`,
                borderColor: `${primaryColor}35`,
                color: primaryColor,
              }}
            >
              <CalendarIcon className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">{counts.todayCount}</span>
            <span className="text-xs text-slate-500">atendimentos hoje</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {freeSlotsToday.length} horários livres disponíveis hoje
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'PENDENTE' ? 'ALL' : 'PENDENTE')}
          className={`text-left rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer ${
            counts.pending > 0
              ? 'border-amber-300 bg-amber-50/70 hover:bg-amber-50'
              : 'border-[#E2E8F0] bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Fila de Triagem
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 border border-amber-300 text-amber-700">
              <AlertCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">{counts.pending}</span>
            <span className="text-xs font-semibold text-amber-800">aguardando 1-clique</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {counts.confirmed} já confirmados na fila
          </p>
        </button>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Receita na Agenda
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatBRL(counts.revenueProjected)}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-700 font-medium tabular-nums">
            {formatBRL(counts.revenueCompleted)} já concluídos no caixa
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Equipe & Capacidade
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {professionals.filter((p) => p.isActive).length}
            </span>
            <span className="text-xs text-slate-500">profissionais ativos</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {services.filter((s) => s.isActive).length} serviços ativos no catálogo
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
        {/* Status Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none text-xs font-medium">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-[#F1F5F9] text-slate-900 font-bold border border-[#E2E8F0]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            Todos ({counts.total})
          </button>

          <button
            id="filter-pending-btn"
            onClick={() => setStatusFilter('PENDENTE')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'PENDENTE'
                ? 'bg-amber-50 text-amber-800 border border-amber-300 font-bold'
                : 'text-amber-700 hover:bg-amber-50/70'
            }`}
          >
            <span>Pendentes</span>
            {counts.pending > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white tabular-nums">
                {counts.pending}
              </span>
            )}
          </button>

          <button
            onClick={() => setStatusFilter('CONFIRMADO')}
            className={`rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'CONFIRMADO'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            Confirmados ({counts.confirmed})
          </button>

          <button
            onClick={() => setStatusFilter('CONCLUIDO')}
            className={`rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'CONCLUIDO'
                ? 'bg-blue-50 text-blue-800 border border-blue-300 font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            Concluídos ({counts.completed})
          </button>

          <button
            onClick={() => setStatusFilter('CANCELADO')}
            className={`rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'CANCELADO'
                ? 'bg-rose-50 text-rose-800 border border-rose-300 font-bold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            Cancelados
          </button>
        </div>

        {/* Date Filter & Search */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={professionalFilter}
            onChange={(e) => setProfessionalFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Toda a Equipe</option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as any)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Todo Período</option>
            <option value="TODAY">Apenas Hoje</option>
            <option value="TOMORROW">Apenas Amanhã</option>
            <option value="WEEK">Próximos 7 Dias</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar cliente ou serviço..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* GRID 8/4 COLUMNS: Left 8 cols (Esteira de Triagem) + Right 4 cols (Radar do Dia + WhatsApp Instance Status) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          {viewMode === 'TIMELINE' ? (
            /* =========================================================
               VIEW 3: GRADE DO DIA / TIMELINE POR HORÁRIO
               ========================================================= */
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CalendarClock className="h-4 w-4" style={{ color: primaryColor }} />
                    <span>Linha do Tempo de Ocupação Diária</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Clique em qualquer horário livre abaixo para abrir o agendamento imediato naquele horário.
                  </p>
                </div>
                <input
                  type="date"
                  value={timelineDate}
                  onChange={(e) => setTimelineDate(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none tabular-nums"
                />
              </div>

              <div className="space-y-2">
                {[
                  '08:00',
                  '09:00',
                  '10:00',
                  '11:00',
                  '12:00',
                  '13:00',
                  '14:00',
                  '15:00',
                  '16:00',
                  '17:00',
                  '18:00',
                  '19:00',
                ].map((hourSlot) => {
                  const slotApps = appointments.filter(
                    (a) =>
                      a.date === timelineDate &&
                      a.status !== 'CANCELADO' &&
                      (professionalFilter === 'ALL' || a.professionalId === professionalFilter) &&
                      a.startTime.slice(0, 2) === hourSlot.slice(0, 2)
                  );

                  return (
                    <div
                      key={hourSlot}
                      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 hover:border-slate-300 transition-all"
                    >
                      <div className="flex items-center gap-2 sm:w-24 shrink-0">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-mono text-xs font-extrabold text-slate-700 tabular-nums">
                          {hourSlot}
                        </span>
                      </div>

                      {slotApps.length > 0 ? (
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                          {slotApps.map((app) => (
                            <div
                              key={app.id}
                              className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs shadow-2xs"
                              style={{
                                borderLeftWidth: '4px',
                                borderLeftColor:
                                  app.status === 'PENDENTE'
                                    ? '#f59e0b'
                                    : app.status === 'CONFIRMADO'
                                    ? '#10b981'
                                    : primaryColor,
                              }}
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate tabular-nums">
                                  {app.startTime} - {app.clientName}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {app.serviceName} • {app.professionalName || 'Equipe'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                {app.status === 'PENDENTE' && (
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(app)}
                                    style={{ backgroundColor: primaryColor }}
                                    className="rounded-lg px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                  >
                                    Aprovar
                                  </button>
                                )}
                                {app.status === 'CONFIRMADO' && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenCheckout(app)}
                                    style={{ backgroundColor: primaryColor }}
                                    className="rounded-lg px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                  >
                                    Checkout
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex-1 flex items-center justify-between">
                          <span className="text-xs text-slate-400 italic">
                            Horário livre na grade
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickSlotClick(hourSlot)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                          >
                            <Plus className="h-3 w-3" style={{ color: primaryColor }} />
                            <span>Encaixar às {hourSlot}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'KANBAN' ? (
            /* =========================================================
               VIEW 2: QUADRO KANBAN DINÂMICO POR STATUS
               ========================================================= */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  status: 'PENDENTE' as AppointmentStatus,
                  title: 'Triagem / Pendentes',
                  badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
                  borderLeft: 'border-l-4 border-l-amber-500',
                },
                {
                  status: 'CONFIRMADO' as AppointmentStatus,
                  title: 'Confirmados na Fila',
                  badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
                  borderLeft: 'border-l-4 border-l-emerald-500',
                },
                {
                  status: 'CONCLUIDO' as AppointmentStatus,
                  title: 'Concluídos & Pagos',
                  badgeClass: 'bg-blue-50 text-blue-800 border-blue-300',
                  borderLeft: 'border-l-4 border-l-blue-500',
                },
              ].map((col) => {
                const colItems = filteredAppointments.filter((a) => a.status === col.status);
                const colTotal = colItems.reduce(
                  (acc, a) => acc + (a.finalAmount ?? a.servicePrice ?? 0),
                  0
                );
                return (
                  <div
                    key={col.status}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] p-3.5 flex flex-col gap-3 min-h-[380px]"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-xs font-bold ${col.badgeClass}`}
                        >
                          {col.title}
                        </span>
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          ({colItems.length})
                        </span>
                      </div>
                      <span className="text-xs font-bold text-slate-700 tabular-nums">
                        {formatBRL(colTotal)}
                      </span>
                    </div>

                    {colItems.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400 text-xs">
                        Nenhum atendimento nesta etapa.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {colItems.map((app) => (
                          <div
                            key={app.id}
                            className={`rounded-xl border border-[#E2E8F0] ${col.borderLeft} bg-white p-3 space-y-2 hover:border-slate-300 shadow-2xs transition-all`}
                          >
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="font-bold text-slate-600">
                                {formatDateBR(app.date).slice(0, 5)} • {app.startTime}
                              </span>
                              <span className="font-extrabold text-slate-900">
                                {formatBRL(app.finalAmount ?? app.servicePrice ?? 0)}
                              </span>
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {app.clientName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {app.serviceName} • {app.professionalName || 'Equipe'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 pt-1">
                              {app.status === 'PENDENTE' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(app)}
                                    style={{ backgroundColor: primaryColor }}
                                    className="flex-1 rounded-lg py-1.5 text-[11px] font-bold text-white cursor-pointer"
                                  >
                                    Aprovar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRejectingApp(app)}
                                    className="rounded-lg border border-[#E2E8F0] px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Recusar
                                  </button>
                                </>
                              )}
                              {app.status === 'CONFIRMADO' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCheckout(app)}
                                  style={{ backgroundColor: primaryColor }}
                                  className="w-full rounded-lg py-1.5 text-[11px] font-bold text-white cursor-pointer"
                                >
                                  Concluir & Caixa
                                </button>
                              )}
                              {app.status === 'CONCLUIDO' && (
                                <span className="text-[10px] text-emerald-700 font-semibold">
                                  ✓ Pago via {app.paymentMethod}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : filteredAppointments.length === 0 ? (
            /* =========================================================
               SMART INTERACTIVE EMPTY STATE
               ========================================================= */
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-4 shadow-2xs">
              <div
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border shadow-2xs"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  borderColor: `${primaryColor}35`,
                  color: primaryColor,
                }}
              >
                <CalendarIcon className="h-7 w-7" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-slate-900">
                  Sua esteira de agendamentos está pronta para operar!
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Não há atendimentos registrados para os filtros atuais de{' '}
                  <strong className="text-slate-800">{profile.businessName}</strong>. Cadastre um agendamento pelo botão superior ou popule com exemplos para testar.
                </p>
              </div>

              {onGenerateDemoAppointments && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onGenerateDemoAppointments}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-4 py-2.5 text-xs font-bold text-amber-800 transition-all cursor-pointer"
                  >
                    <Zap className="h-4 w-4 text-amber-600" />
                    <span>Gerar 4 Agendamentos de Exemplo</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* =========================================================
               VIEW 1: ESTEIRA DE TRIAGEM (LISTA COM FAIXA LATERAL ÂMBAR / ESMERALDA)
               ========================================================= */
            <div className="space-y-3">
              {filteredAppointments.map((app) => {
                const isPending = app.status === 'PENDENTE';
                const isConfirmed = app.status === 'CONFIRMADO';
                const isCompleted = app.status === 'CONCLUIDO';
                const isCancelled = app.status === 'CANCELADO';

                return (
                  <div
                    key={app.id}
                    id={`appointment-card-${app.id}`}
                    className={`rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs transition-all hover:border-slate-300 ${
                      isPending
                        ? 'border-l-[5px] border-l-amber-500'
                        : isConfirmed
                        ? 'border-l-[5px] border-l-emerald-500'
                        : isCompleted
                        ? 'border-l-[5px] border-l-blue-500 opacity-95'
                        : 'border-l-[5px] border-l-rose-400 opacity-70'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Left: Time badge & Client info */}
                      <div className="flex items-start gap-3.5">
                        {/* Time Box */}
                        <div
                          className={`flex flex-col items-center justify-center min-w-[74px] rounded-xl p-2.5 text-center border tabular-nums ${
                            isPending
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : isConfirmed
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : isCompleted
                              ? 'border-[#E2E8F0] bg-[#F1F5F9] text-slate-700'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-400'
                          }`}
                        >
                          <span className="text-[10px] uppercase font-bold">
                            {formatDateBR(app.date).slice(0, 5)}
                          </span>
                          <span className="text-sm font-extrabold my-0.5">{app.startTime}</span>
                          <span className="text-[9px] opacity-80">{app.endTime}</span>
                        </div>

                        {/* Client & Service details */}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5 text-slate-400" />
                              <span>
                                {app.clientName && app.clientName !== 'Horário Reservado'
                                  ? app.clientName
                                  : 'Cliente Agendado'}
                              </span>
                            </span>

                            {/* Status Badge */}
                            {isPending && (
                              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                                PENDENTE (Triagem)
                              </span>
                            )}
                            {isConfirmed && (
                              <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                CONFIRMADO
                              </span>
                            )}
                            {isCompleted && (
                              <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 flex items-center gap-1">
                                <CheckCircle className="h-3 w-3" />
                                <span>CONCLUÍDO • {app.paymentMethod}</span>
                              </span>
                            )}
                            {isCancelled && (
                              <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                                CANCELADO
                              </span>
                            )}

                            {/* LGPD Status Badge */}
                            {app.isAnonymized ? (
                              <span className="rounded-full bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-semibold text-purple-700 flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                <span>Anonimizado (LGPD)</span>
                              </span>
                            ) : app.lgpdConsent ? (
                              <span
                                className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-700 flex items-center gap-1"
                                title="Consentimento LGPD registrado"
                              >
                                <ShieldCheck className="h-3 w-3" />
                                <span>LGPD OK</span>
                              </span>
                            ) : null}

                            {/* Professional Assigned Badge */}
                            {app.professionalName && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border"
                                style={{
                                  backgroundColor: `${professionals.find((p) => p.id === app.professionalId)?.color || '#10b981'}12`,
                                  borderColor: `${professionals.find((p) => p.id === app.professionalId)?.color || '#10b981'}35`,
                                  color: professionals.find((p) => p.id === app.professionalId)?.color || '#10b981',
                                }}
                              >
                                <Users className="h-3 w-3" />
                                <span>{app.professionalName}</span>
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                            <span className="font-semibold text-slate-800">
                              {app.serviceName || services.find((s) => s.id === app.serviceId)?.name || 'Serviço'}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-500">{app.serviceDuration || 60} min</span>
                            <span className="text-slate-300">•</span>
                            <span className="font-extrabold text-slate-900">
                              {formatBRL(app.finalAmount ?? app.servicePrice ?? services.find((s) => s.id === app.serviceId)?.price ?? 0)}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="flex items-center gap-1 text-slate-500">
                              <Phone className="h-3 w-3 text-slate-400" />
                              <span>{formatDisplayPhone(app.clientPhone)}</span>
                            </span>
                          </div>

                          {app.notes && (
                            <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1 inline-block border border-amber-200">
                              📝 <em>Obs:</em> {app.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Operational Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
                        {isPending && (
                          <>
                            <button
                              id={`btn-approve-${app.id}`}
                              onClick={() => handleApprove(app)}
                              style={{ backgroundColor: primaryColor }}
                              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:opacity-95 cursor-pointer"
                              title="Aprovar e disparar confirmação no WhatsApp"
                            >
                              <Check className="h-4 w-4" />
                              <span>Aprovar & WhatsApp</span>
                            </button>

                            <button
                              id={`btn-reject-${app.id}`}
                              onClick={() => setRejectingApp(app)}
                              className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-all cursor-pointer"
                              title="Recusar agendamento e sugerir reagendamento"
                            >
                              <X className="h-4 w-4" />
                              <span>Recusar</span>
                            </button>
                          </>
                        )}

                        {isConfirmed && (
                          <>
                            <button
                              id={`btn-checkout-${app.id}`}
                              onClick={() => onOpenCheckout(app)}
                              style={{ backgroundColor: primaryColor }}
                              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:opacity-95 cursor-pointer"
                              title="Atendimento finalizado: selecionar método de pagamento e lançar no caixa"
                            >
                              <CreditCard className="h-4 w-4" />
                              <span>Concluir & Fechar Caixa</span>
                            </button>

                            <a
                              id={`btn-reminder-wa-${app.id}`}
                              href={createAppointmentReminderWhatsAppLink(app, profile)}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-[#F1F5F9] transition-colors"
                              title="Disparar mensagem amigável de lembrete no WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Lembrete</span>
                            </a>

                            <button
                              onClick={() => onUpdateStatus(app.id, 'CANCELADO')}
                              className="flex items-center justify-center h-8 w-8 rounded-xl border border-[#E2E8F0] text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Cancelar agendamento"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}

                        {isCompleted && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">
                              Recebido via <strong className="text-slate-900">{app.paymentMethod}</strong>
                            </span>
                          </div>
                        )}

                        {/* LGPD Right to Erasure / Anonymization Action */}
                        {!app.isAnonymized && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnonymizingApp(app);
                              setAnonymizeSuccessMsg(null);
                            }}
                            className="flex items-center justify-center h-8 w-8 rounded-xl border border-[#E2E8F0] text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                            title="Anonimizar dados pessoais deste cliente (LGPD Art. 18)"
                          >
                            <UserX className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR (4 COLS): RADAR DO DIA, HORÁRIOS LIVRES & STATUS REAL DO WHATSAPP */}
        <aside className="xl:col-span-4 space-y-4">
          {/* Card 1: Status Real da Instância WhatsApp (Exclusivo para Gestores/Proprietários) */}
          {!isProfessional && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
                      isWaConnected
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                        : 'bg-amber-50 border-amber-200 text-amber-600'
                    }`}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      Instância WhatsApp
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      Evolution API v2 / Fallback wa.me
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={checkWhatsAppStatus}
                  disabled={isCheckingWa}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] p-1.5 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                  title="Verificar status da instância WhatsApp"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCheckingWa ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div
                className={`rounded-xl border p-3 text-xs flex items-start gap-2.5 ${
                  isWaConnected
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    : 'border-amber-200 bg-amber-50/70 text-amber-900'
                }`}
              >
                <span
                  className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                    isWaConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <div className="space-y-0.5">
                  <p className="font-bold">
                    {isWaConnected
                      ? `Evolution API Conectada (${waStatus?.instanceName || profile.whatsappInstanceName || `agendaflow-${profile.id}`})`
                      : 'Fallback Direto wa.me Ativo'}
                  </p>
                  <p className="text-[11px] opacity-85 leading-relaxed">
                    {isWaConnected
                      ? 'Disparos automáticos de confirmação e lembretes via webhook.'
                      : 'Aprovações e lembretes abrem conversa pré-preenchida em 1 clique via wa.me.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Card 2: Horários Livres Hoje (1-Click Booking) */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" style={{ color: primaryColor }} />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Radar do Dia ({formatDateBR(timelineDate).slice(0, 5)})
                </h3>
              </div>
              <input
                type="date"
                value={timelineDate}
                onChange={(e) => setTimelineDate(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none tabular-nums"
              />
            </div>

            <p className="text-[11px] text-slate-500">
              Clique em um horário livre para abrir o encaixe rápido:
            </p>

            {freeSlotsToday.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center text-xs text-slate-500">
                Agenda fechada ou sem horários livres para esta data.
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {freeSlotsToday.slice(0, 16).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => handleQuickSlotClick(slot)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] hover:border-slate-300 py-1.5 text-center font-mono text-xs font-bold text-slate-700 hover:text-slate-900 transition-all cursor-pointer tabular-nums"
                    title={`Agendar cliente às ${slot}`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Card 3: Ocupação da Equipe */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" style={{ color: primaryColor }} />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Ocupação da Equipe
                </h3>
              </div>
              {professionalFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setProfessionalFilter('ALL')}
                  className="text-[11px] font-bold hover:underline cursor-pointer"
                  style={{ color: primaryColor }}
                >
                  Ver todos
                </button>
              )}
            </div>

            <div className="space-y-2">
              {professionals.map((prof) => {
                const profCount = appointments.filter(
                  (a) => a.professionalId === prof.id && a.status !== 'CANCELADO'
                ).length;
                const isSelected = professionalFilter === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() =>
                      setProfessionalFilter(isSelected ? 'ALL' : prof.id)
                    }
                    className={`w-full flex items-center justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-slate-400 bg-[#F1F5F9] shadow-2xs'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: prof.color || primaryColor }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{prof.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{prof.role}</p>
                      </div>
                    </div>
                    <span className="rounded-lg bg-white border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-bold text-slate-700 shrink-0 tabular-nums">
                      {profCount} ag.
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL: Reject confirmation */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Recusar Solicitação</h3>
              <button
                onClick={() => setRejectingApp(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Você está prestes a recusar o agendamento de <strong>{rejectingApp.clientName}</strong> para{' '}
              <strong>{formatDateBR(rejectingApp.date)}</strong> às <strong>{rejectingApp.startTime}</strong>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Motivo (será incluído na mensagem cordial do WhatsApp):
              </label>
              <input
                type="text"
                placeholder="Ex: Conflito imprevisto de horário, estúdio fechado para reforma"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectingApp(null)}
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9]"
              >
                Voltar
              </button>
              <button
                type="button"
                id="btn-confirm-reject-dialog"
                onClick={handleConfirmReject}
                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Recusar & Enviar WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Manual Appointment Creation */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Novo Agendamento</h3>
                <p className="text-xs text-slate-500">
                  Cadastre atendimentos recebidos por telefone ou presencialmente.
                </p>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nome do Cliente *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome completo do cliente"
                  value={manualClientName}
                  onChange={(e) => setManualClientName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  WhatsApp / Telefone *
                </label>
                <input
                  type="text"
                  required
                  placeholder="(11) 99999-0000"
                  value={manualClientPhone}
                  onChange={(e) => handleManualPhoneChange(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                />
                {recognizedManualClient && (
                  <p className="mt-1 text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                    ✨ Cliente reconhecido no sistema: <strong>{recognizedManualClient}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Serviço *
                </label>
                <select
                  value={manualServiceId}
                  onChange={(e) => setManualServiceId(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {services
                    .filter((s) => s.isActive)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.durationMinutes} min - {formatBRL(s.price)})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Profissional da Equipe *
                </label>
                <select
                  value={manualProfessionalId}
                  onChange={(e) => setManualProfessionalId(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {professionals
                    .filter((p) => p.isActive)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.role})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Data *</label>
                  <input
                    type="date"
                    required
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Horário de Início *</label>
                  <input
                    type="time"
                    required
                    value={manualStartTime}
                    onChange={(e) => setManualStartTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Observações:</label>
                <textarea
                  rows={2}
                  placeholder="Detalhes ou preferências do cliente..."
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-save-manual-appointment"
                  style={{ backgroundColor: primaryColor }}
                  className="flex-1 rounded-xl py-2.5 font-bold text-white shadow-sm hover:opacity-95 transition-all"
                >
                  Salvar na Agenda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LGPD Anonymization (Art. 18) */}
      {anonymizingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-200">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Anonimização LGPD (Art. 18)</h3>
                  <p className="text-[11px] text-slate-500">Direito à eliminação/anonimização de dados</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAnonymizingApp(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {anonymizeSuccessMsg ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-3">
                <CheckCircle className="h-9 w-9 text-emerald-600 mx-auto" />
                <p className="text-xs text-emerald-800 font-semibold leading-relaxed">{anonymizeSuccessMsg}</p>
                <button
                  type="button"
                  onClick={() => setAnonymizingApp(null)}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 shadow-sm"
                >
                  Concluir
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1 text-xs">
                  <div className="text-slate-500">Titular solicitante:</div>
                  <div className="font-bold text-slate-900 text-sm">{anonymizingApp.clientName}</div>
                  <div className="text-slate-500 font-mono tabular-nums">Telefone: {anonymizingApp.clientPhone}</div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Esta ação substituirá o Nome por <em>"Cliente Anonimizado (LGPD)"</em> e apagará telefone, e-mail e anotações/alergias deste cliente em conformidade com o{' '}
                  <strong>Art. 18 da Lei Federal nº 13.709/2018</strong>. Os valores financeiros e registros de data serão mantidos desvinculados para fins de auditoria contábil.
                </p>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAnonymizingApp(null)}
                    className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isAnonymizingLoading}
                    onClick={async () => {
                      setIsAnonymizingLoading(true);
                      try {
                        const res = await ApiService.anonymizeClientData(anonymizingApp.clientPhone);
                        setAnonymizeSuccessMsg(res.message || 'Dados anonimizados com sucesso.');
                        if (onRefreshAppointments) {
                          onRefreshAppointments();
                        }
                      } catch (err: any) {
                        alert(err.message || 'Erro ao anonimizar.');
                      } finally {
                        setIsAnonymizingLoading(false);
                      }
                    }}
                    className="flex-1 rounded-xl bg-purple-600 hover:bg-purple-500 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50 transition-colors"
                  >
                    {isAnonymizingLoading ? 'Anonimizando...' : 'Confirmar Anonimização'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
