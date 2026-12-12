import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  UserProfile,
  BusinessHour,
  ScheduleBlock,
  ServiceItem,
  Appointment,
  Transaction,
  AppointmentStatus,
  PaymentMethod,
  Professional,
  UserAccount,
  SubscriptionDetails,
  SubscriptionPlanPricing,
} from './types';
import { StorageService } from './lib/storage';
import { ApiService, getStoredAuthToken } from './lib/api';
import {
  DEFAULT_SESSION_EXPIRED_MESSAGE,
  SESSION_EXPIRED_EVENT,
  SessionExpiredEventDetail,
  getTokenExpirationMs,
  isTokenExpired,
} from './lib/auth';
import { AppSidebar, DashboardTab } from './components/layout/AppSidebar';
import { AppointmentsManager } from './components/dashboard/AppointmentsManager';
import { FinancialDashboard } from './components/dashboard/FinancialDashboard';
import { ScheduleSettings } from './components/dashboard/ScheduleSettings';
import { WhatsAppHub } from './components/dashboard/whatsapp/WhatsAppHub';
import { ServicesCatalog } from './components/dashboard/ServicesCatalog';
import { TeamManager } from './components/dashboard/TeamManager';
import { SalonRegisterModal } from './components/onboarding/SalonRegisterModal';
import { CheckoutModal } from './components/dashboard/CheckoutModal';
import { PublicBookingView } from './components/booking/PublicBookingView';
import { AuthModal } from './components/auth/AuthModal';
import { AuthGateway } from './components/auth/AuthGateway';
import { SubscriptionModal } from './components/subscription/SubscriptionModal';
import { BrandSettingsModal } from './components/branding/BrandSettingsModal';
import { SuperAdminModal } from './components/admin/SuperAdminModal';
import {
  Smartphone,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  Palette,
  Store,
  MapPin,
  Shield,
} from 'lucide-react';

export default function App() {
  // Navigation
  const [currentTab, setCurrentTab] = useState<DashboardTab>('agenda');
  const [mobilePreview, setMobilePreview] = useState(true);

  // User Auth & SaaS Subscription States
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    StorageService.getCurrentUser()
  );
  const [subscription, setSubscription] = useState<SubscriptionDetails>(() =>
    StorageService.getSubscription()
  );

  // Core Data States initialized from StorageService with strict multi-tenancy isolation
  const [salons, setSalons] = useState<UserProfile[]>(() =>
    StorageService.getSalonsForUser(StorageService.getCurrentUser())
  );
  const [profile, setProfile] = useState<UserProfile>(() =>
    StorageService.getCurrentSalon(StorageService.getCurrentUser())
  );
  const [professionals, setProfessionals] = useState<Professional[]>(() =>
    StorageService.getProfessionals(StorageService.getCurrentSalon(StorageService.getCurrentUser())?.id)
  );
  const [businessHours, setBusinessHours] = useState<BusinessHour[]>(() =>
    StorageService.getBusinessHours()
  );
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>(() =>
    StorageService.getScheduleBlocks(StorageService.getCurrentSalon(StorageService.getCurrentUser())?.id)
  );
  const [services, setServices] = useState<ServiceItem[]>(() =>
    StorageService.getServices(StorageService.getCurrentSalon(StorageService.getCurrentUser())?.id)
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    StorageService.getAppointments(StorageService.getCurrentSalon(StorageService.getCurrentUser())?.id)
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    StorageService.getTransactions(StorageService.getCurrentSalon(StorageService.getCurrentUser())?.id)
  );

  // Reloads all domain state isolated to the selected salon
  const reloadSalonData = useCallback((targetSalon: UserProfile) => {
    setProfile(targetSalon);
    setProfessionals(StorageService.getProfessionals(targetSalon.id));
    setServices(StorageService.getServices(targetSalon.id));
    setAppointments(StorageService.getAppointments(targetSalon.id));
    setTransactions(StorageService.getTransactions(targetSalon.id));
    setScheduleBlocks(StorageService.getScheduleBlocks(targetSalon.id));
  }, []);

  // Modals
  const [isSalonModalOpen, setIsSalonModalOpen] = useState(false);
  const [checkoutAppointment, setCheckoutAppointment] = useState<Appointment | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [isSuperAdminModalOpen, setIsSuperAdminModalOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('agendaflow_super_admin_modal_open') === 'true';
    } catch {
      return false;
    }
  });

  const handleSetSuperAdminModalOpen = useCallback((open: boolean) => {
    try {
      if (open) {
        sessionStorage.setItem('agendaflow_super_admin_modal_open', 'true');
      } else {
        sessionStorage.removeItem('agendaflow_super_admin_modal_open');
      }
    } catch {
      // ignore storage errors
    }
    setIsSuperAdminModalOpen(open);
  }, []);

  // Toast / Notification banner & Session Expiration Notice
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [sessionVersion, setSessionVersion] = useState(0);
  const toastTimerRef = useRef<number | null>(null);
  const currentUserRef = useRef<UserAccount | null>(currentUser);
  const currentTabRef = useRef<DashboardTab>(currentTab);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    currentTabRef.current = currentTab;
  }, [currentTab]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  // Auto-logout handler triggered on JWT expiration (event, timer, or visibilitychange)
  const handleSessionExpired = useCallback(
    (reason?: string) => {
      const hadActiveSession = Boolean(currentUserRef.current || getStoredAuthToken());
      if (!hadActiveSession) {
        return;
      }

      const friendlyMessage = reason || DEFAULT_SESSION_EXPIRED_MESSAGE;

      StorageService.clearSession();
      ApiService.logout();

      setIsCheckoutOpen(false);
      setCheckoutAppointment(null);
      setIsSalonModalOpen(false);
      setIsAuthModalOpen(false);
      setIsSubscriptionModalOpen(false);
      setIsBrandModalOpen(false);
      handleSetSuperAdminModalOpen(false);

      currentUserRef.current = null;
      setCurrentUser(null);

      const publicSalons = StorageService.getSalonsForUser(null);
      setSalons(publicSalons);
      const publicDefault = StorageService.getCurrentSalon(null);
      reloadSalonData(publicDefault);

      setSessionExpiredNotice(friendlyMessage);
      if (currentTabRef.current !== 'cliente') {
        setCurrentTab('agenda');
        showToast(friendlyMessage);
      }
    },
    [handleSetSuperAdminModalOpen, reloadSalonData, showToast]
  );

  // Listen to global session expiration events emitted by the HTTP client
  useEffect(() => {
    const onSessionExpired = (event: Event) => {
      const detail = (event as CustomEvent<SessionExpiredEventDetail>).detail;
      handleSessionExpired(detail?.reason || DEFAULT_SESSION_EXPIRED_MESSAGE);
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    };
  }, [handleSessionExpired]);

  // Proactive JWT expiration monitoring: exact exp timer + visibilitychange revalidation
  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const initialToken = getStoredAuthToken();
    if (!initialToken) {
      return;
    }

    const revalidateToken = (): boolean => {
      const activeToken = getStoredAuthToken();
      if (!activeToken) {
        return true;
      }
      if (isTokenExpired(activeToken)) {
        handleSessionExpired(DEFAULT_SESSION_EXPIRED_MESSAGE);
        return false;
      }
      return true;
    };

    if (!revalidateToken()) {
      return;
    }

    let timerId: number | null = null;
    const MAX_TIMEOUT_MS = 2_147_483_647;

    const scheduleExpirationCheck = () => {
      const activeToken = getStoredAuthToken();
      if (!activeToken) return;

      const expMs = getTokenExpirationMs(activeToken);
      if (expMs === null) {
        handleSessionExpired(DEFAULT_SESSION_EXPIRED_MESSAGE);
        return;
      }

      const remainingMs = expMs - Date.now();
      if (remainingMs <= 0) {
        handleSessionExpired(DEFAULT_SESSION_EXPIRED_MESSAGE);
        return;
      }

      const delay = Math.min(remainingMs, MAX_TIMEOUT_MS);
      timerId = window.setTimeout(() => {
        const latestToken = getStoredAuthToken();
        if (!latestToken) return;
        const latestExpMs = getTokenExpirationMs(latestToken);
        if (latestExpMs === null || Date.now() >= latestExpMs || isTokenExpired(latestToken)) {
          handleSessionExpired(DEFAULT_SESSION_EXPIRED_MESSAGE);
        } else {
          scheduleExpirationCheck();
        }
      }, delay);
    };

    scheduleExpirationCheck();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        revalidateToken();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentUser, sessionVersion, handleSessionExpired]);

  // Sync initial state from backend monolith
  useEffect(() => {
    const activeToken = getStoredAuthToken();
    if (currentUser && activeToken && isTokenExpired(activeToken)) {
      return;
    }

    ApiService.getAppointments().then((serverApps) => {
      if (serverApps && serverApps.length > 0) {
        // Validate that server returned unmasked data before setting
        const hasValidData = serverApps.some(
          (a) => a.clientName !== 'Horário Reservado' && a.clientPhone !== '(XX) XXXXX-XXXX'
        );
        if (hasValidData) {
          const currentSalonId = StorageService.getCurrentSalon(currentUser)?.id || 'salon_principal';
          const salonApps = serverApps.filter((a) => (a.salonId || 'salon_principal') === currentSalonId);
          if (salonApps.length > 0) {
            setAppointments(salonApps);
          }
        }
      }
    });

    if (currentUser && currentUser.role !== 'PROFISSIONAL') {
      ApiService.getTransactions().then((serverTxs) => {
        if (serverTxs && serverTxs.length > 0) {
          const currentSalonId = StorageService.getCurrentSalon(currentUser)?.id || 'salon_principal';
          const salonTxs = serverTxs.filter((t) => (t.salonId || 'salon_principal') === currentSalonId);
          if (salonTxs.length > 0) {
            setTransactions(salonTxs);
          }
        }
      });
    }
  }, [currentUser?.id]);

  // Save changes to localStorage scoped by current salon id
  useEffect(() => {
    if (profile?.id) {
      StorageService.saveBusinessHours(businessHours);
    }
  }, [businessHours, profile?.id]);

  useEffect(() => {
    if (profile?.id) {
      StorageService.saveScheduleBlocks(scheduleBlocks, profile.id);
    }
  }, [scheduleBlocks, profile?.id]);

  useEffect(() => {
    if (profile?.id) {
      StorageService.saveServices(services, profile.id);
    }
  }, [services, profile?.id]);

  useEffect(() => {
    if (profile?.id) {
      StorageService.saveProfessionals(professionals, profile.id);
    }
  }, [professionals, profile?.id]);

  useEffect(() => {
    if (profile?.id) {
      StorageService.saveAppointments(appointments, profile.id);
    }
  }, [appointments, profile?.id]);

  useEffect(() => {
    if (profile?.id) {
      StorageService.saveTransactions(transactions, profile.id);
    }
  }, [transactions, profile?.id]);

  // Pending count for badges
  const pendingCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'PENDENTE').length;
  }, [appointments]);

  // Salon Handlers with multi-tenancy verification
  const handleSwitchSalon = (salonId: string) => {
    try {
      const updated = StorageService.switchSalon(salonId, currentUser);
      reloadSalonData(updated);
      setSalons(StorageService.getSalonsForUser(currentUser));
      showToast(`Ambiente alterado para "${updated.businessName}"!`);
    } catch (err: any) {
      showToast(err.message || 'Acesso negado a este estabelecimento.');
    }
  };

  const handleCreateSalon = (data: {
    name: string;
    businessName: string;
    businessType: string;
    phone: string;
    email?: string;
    address: string;
    city: string;
    pixKey?: string;
    bio?: string;
    avatarUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
  }) => {
    const res = StorageService.createSalon({
      ...data,
      ownerUserId: currentUser?.id,
    });
    ApiService.saveSalon(res.salon);
    if (currentUser && !currentUser.salonId) {
      currentUser.salonId = res.salon.id;
      StorageService.setCurrentUser(currentUser);
      const accounts = StorageService.getAccounts().map((a) =>
        a.id === currentUser.id ? { ...a, salonId: res.salon.id } : a
      );
      StorageService.saveAccounts(accounts);
    }
    const userSalons = StorageService.getSalonsForUser(currentUser);
    setSalons(userSalons);
    reloadSalonData(res.salon);
    showToast(`Estabelecimento "${res.salon.businessName}" cadastrado com sucesso!`);
  };

  const handleUpdateSalon = (updatedProfile: UserProfile) => {
    try {
      StorageService.saveProfile(updatedProfile, currentUser);
      ApiService.saveSalon(updatedProfile);
      setProfile(updatedProfile);
      setSalons(StorageService.getSalonsForUser(currentUser));
      showToast('Dados do estabelecimento atualizados!');
    } catch (err: any) {
      showToast(err.message || 'Erro ao atualizar dados do estabelecimento.');
    }
  };

  // Auth Handlers with strict multi-tenant context reload
  const handleLogin = (account: UserAccount) => {
    setSessionExpiredNotice(null);
    StorageService.setCurrentUser(account);
    setCurrentUser(account);
    setSessionVersion((v) => v + 1);
    const userSalons = StorageService.getSalonsForUser(account);
    setSalons(userSalons);
    const activeSalon = StorageService.getCurrentSalon(account);
    reloadSalonData(activeSalon);
    showToast(`Bem-vindo(a) de volta, ${account.name}!`);
  };

  const handleRegister = (account: UserAccount) => {
    setSessionExpiredNotice(null);
    StorageService.setCurrentUser(account);
    setCurrentUser(account);
    setSessionVersion((v) => v + 1);
    const userSalons = StorageService.getSalonsForUser(account);
    setSalons(userSalons);
    const activeSalon = StorageService.getCurrentSalon(account);
    reloadSalonData(activeSalon);
    showToast(`Conta criada com sucesso! Estabelecimento configurado para ${account.name}.`);
  };

  const handleLogout = () => {
    setSessionExpiredNotice(null);
    StorageService.clearSession();
    ApiService.logout();
    handleSetSuperAdminModalOpen(false);
    setCurrentUser(null);
    const publicSalons = StorageService.getSalonsForUser(null);
    setSalons(publicSalons);
    const publicDefault = StorageService.getCurrentSalon(null);
    reloadSalonData(publicDefault);
    showToast('Você saiu da sua conta.');
  };

  // Subscription Pricing Update Handler
  const handleUpdateSubscriptionPricing = (newPricing: SubscriptionPlanPricing) => {
    const updated = StorageService.updateSubscriptionPricing(newPricing);
    ApiService.saveSubscription(updated);
    setSubscription(updated);
    showToast('Tabela de tarifas da assinatura atualizada com sucesso!');
  };

  // Salon Visual Identity / Branding Handler
  const handleSaveBrand = (updatedSalon: UserProfile) => {
    StorageService.saveProfile(updatedSalon, currentUser);
    ApiService.saveSalon(updatedSalon);
    setProfile(updatedSalon);
    setSalons(StorageService.getSalonsForUser(currentUser));
    showToast('Identidade visual e logotipo do salão salvos com sucesso!');
  };

  // Appointment Status Handlers
  const handleUpdateAppointmentStatus = (id: string, newStatus: AppointmentStatus) => {
    setAppointments((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
    );
    ApiService.updateAppointment(id, { status: newStatus });
    if (newStatus === 'CONFIRMADO') {
      showToast('Agendamento confirmado com sucesso! Mensagem no WhatsApp gerada.');
    } else if (newStatus === 'CANCELADO') {
      showToast('Agendamento cancelado.');
    }
  };

  // Open Checkout for completed appointment
  const handleOpenCheckout = (app: Appointment) => {
    setCheckoutAppointment(app);
    setIsCheckoutOpen(true);
  };

  // Checkout Completion (Atomic status update + transaction creation + commission calculation)
  const handleCompleteCheckout = ({
    appointmentId,
    paymentMethod,
    finalAmount,
    additionalProductAmount,
    productDescription,
    tipAmount,
  }: {
    appointmentId: string;
    paymentMethod: PaymentMethod;
    finalAmount: number;
    additionalProductAmount?: number;
    productDescription?: string;
    tipAmount?: number;
  }) => {
    const app = appointments.find((a) => a.id === appointmentId);
    if (!app) return;

    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const mainTxId = `trx_${Date.now()}`;

    // 1. Create main transaction for service (+ tip if any)
    const mainTransaction: Transaction = {
      id: mainTxId,
      salonId: profile.id,
      appointmentId: app.id,
      professionalId: app.professionalId,
      professionalName: app.professionalName,
      type: 'ENTRADA',
      category: 'SERVICO',
      description: `Atendimento: ${app.clientName} (${app.serviceName})${tipAmount ? ` [Inclui R$ ${tipAmount.toFixed(2)} gorjeta]` : ''}`,
      amount: finalAmount - (additionalProductAmount || 0),
      paymentMethod,
      date: todayIso,
      createdAt: now.toISOString(),
    };

    const newTransactions = [mainTransaction];

    if (additionalProductAmount && additionalProductAmount > 0) {
      newTransactions.push({
        id: `trx_${Date.now()}_prod`,
        salonId: profile.id,
        appointmentId: app.id,
        professionalId: app.professionalId,
        professionalName: app.professionalName,
        type: 'ENTRADA',
        category: 'PRODUTO',
        description: productDescription || `Produto extra vendido no atendimento de ${app.clientName}`,
        amount: additionalProductAmount,
        paymentMethod,
        date: todayIso,
        createdAt: now.toISOString(),
      });
    }

    setTransactions((prev) => [...newTransactions, ...prev]);
    newTransactions.forEach((tx) => ApiService.createTransaction(tx));

    // 2. Mark appointment as CONCLUIDO
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: 'CONCLUIDO',
              paymentMethod,
              finalAmount,
              productAmount: additionalProductAmount,
              tipAmount,
              completedAt: now.toISOString(),
              transactionId: mainTxId,
            }
          : a
      )
    );
    ApiService.updateAppointment(appointmentId, {
      status: 'CONCLUIDO',
      paymentMethod,
      finalAmount,
      productAmount: additionalProductAmount,
      tipAmount,
      completedAt: now.toISOString(),
      transactionId: mainTxId,
    });

    showToast(`Atendimento concluído! Receita e comissão lançadas via ${paymentMethod}.`);
  };

  // Add Manual Appointment
  const handleAddManualAppointment = (data: Omit<Appointment, 'id' | 'createdAt'>) => {
    const newApp: Appointment = {
      salonId: profile.id,
      ...data,
      id: `app_man_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setAppointments((prev) => [newApp, ...prev]);
    ApiService.createAppointment(newApp);
    showToast('Agendamento cadastrado com sucesso!');
  };

  // Generate 4 realistic demo appointments for empty salons with 1 click
  const handleGenerateDemoAppointments = () => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const firstProf = professionals[0];
    const secondProf = professionals[1] || firstProf;
    const srv1 = services[0];
    const srv2 = services[1] || srv1;
    const srv3 = services[2] || srv1;

    if (!srv1) return;

    const demoApps: Appointment[] = [
      {
        id: `app_demo_${Date.now()}_1`,
        salonId: profile.id,
        clientName: 'Cliente Teste 1',
        clientPhone: '(11) 99999-0001',
        serviceId: srv1.id,
        serviceName: srv1.name,
        serviceDuration: srv1.durationMinutes,
        servicePrice: srv1.price,
        professionalId: firstProf?.id,
        professionalName: firstProf?.name,
        date: todayIso,
        startTime: '10:00',
        endTime: '11:00',
        status: 'PENDENTE',
        notes: 'Solicitado pelo link da bio — aguardando aprovação 1-clique.',
        lgpdConsent: true,
        lgpdConsentAt: now.toISOString(),
        createdAt: now.toISOString(),
      },
      {
        id: `app_demo_${Date.now()}_2`,
        salonId: profile.id,
        clientName: 'Cliente Teste 2',
        clientPhone: '(11) 99999-0002',
        serviceId: srv2.id,
        serviceName: srv2.name,
        serviceDuration: srv2.durationMinutes,
        servicePrice: srv2.price,
        professionalId: secondProf?.id,
        professionalName: secondProf?.name,
        date: todayIso,
        startTime: '14:00',
        endTime: '15:00',
        status: 'CONFIRMADO',
        notes: 'Cliente recorrente VIP.',
        lgpdConsent: true,
        lgpdConsentAt: now.toISOString(),
        createdAt: now.toISOString(),
      },
      {
        id: `app_demo_${Date.now()}_3`,
        salonId: profile.id,
        clientName: 'Cliente Teste 3',
        clientPhone: '(11) 99999-0003',
        serviceId: srv3.id,
        serviceName: srv3.name,
        serviceDuration: srv3.durationMinutes,
        servicePrice: srv3.price,
        professionalId: firstProf?.id,
        professionalName: firstProf?.name,
        date: todayIso,
        startTime: '16:00',
        endTime: '17:00',
        status: 'CONFIRMADO',
        lgpdConsent: true,
        lgpdConsentAt: now.toISOString(),
        createdAt: now.toISOString(),
      },
      {
        id: `app_demo_${Date.now()}_4`,
        salonId: profile.id,
        clientName: 'Cliente Teste 4',
        clientPhone: '(11) 99999-0004',
        serviceId: srv1.id,
        serviceName: srv1.name,
        serviceDuration: srv1.durationMinutes,
        servicePrice: srv1.price,
        professionalId: secondProf?.id,
        professionalName: secondProf?.name,
        date: todayIso,
        startTime: '09:00',
        endTime: '10:00',
        status: 'CONCLUIDO',
        paymentMethod: 'PIX',
        finalAmount: srv1.price,
        completedAt: now.toISOString(),
        lgpdConsent: true,
        lgpdConsentAt: now.toISOString(),
        createdAt: now.toISOString(),
      },
    ];

    setAppointments((prev) => [...demoApps, ...prev]);
    demoApps.forEach((a) => ApiService.createAppointment(a));
    showToast(`4 agendamentos de demonstração gerados para ${profile.businessName}!`);
  };

  // Client Online Booking submission
  const handleBookFromPublic = (data: Omit<Appointment, 'id' | 'createdAt'>): Appointment => {
    const newApp: Appointment = {
      salonId: profile.id,
      ...data,
      id: `app_pub_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setAppointments((prev) => [newApp, ...prev]);
    ApiService.createAppointment(newApp, { isPublic: true });
    showToast('Nova solicitação de agendamento recebida na Esteira de Triagem!');
    return newApp;
  };

  // Reset Default Data
  const handleResetData = () => {
    if (window.confirm('Deseja restaurar as configurações padrão iniciais do sistema?')) {
      ApiService.resetDatabase().catch(() => {});
      StorageService.resetToDefault();
      handleSetSuperAdminModalOpen(false);
      setCurrentUser(null);
      const updatedSalons = StorageService.getSalonsForUser(null);
      const activeSalon = StorageService.getCurrentSalon(null);
      setSalons(updatedSalons);
      setProfile(activeSalon);
      setProfessionals(StorageService.getProfessionals(activeSalon.id));
      setBusinessHours(StorageService.getBusinessHours());
      setScheduleBlocks(StorageService.getScheduleBlocks(activeSalon.id));
      setServices(StorageService.getServices(activeSalon.id));
      setAppointments(StorageService.getAppointments(activeSalon.id));
      setTransactions(StorageService.getTransactions(activeSalon.id));
      showToast('Configurações iniciais restauradas com sucesso!');
    }
  };

  // 1. PUBLIC CLIENT BOOKING TAB
  if (currentTab === 'cliente') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans selection:bg-emerald-500/15 selection:text-emerald-800">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-white px-4 py-3 text-xs font-semibold text-slate-900 shadow-xl animate-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Minimal admin preview bar for switching back to panel */}
        <header className="sticky top-0 z-40 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg border font-bold text-xs"
              style={{
                backgroundColor: `${profile.primaryColor || '#10b981'}15`,
                borderColor: `${profile.primaryColor || '#10b981'}40`,
                color: profile.primaryColor || '#10b981',
              }}
            >
              AF
            </div>
            <span className="font-bold text-xs text-slate-700 truncate max-w-[180px] sm:max-w-none">
              {profile.businessName} • Link Público de Agendamento
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobilePreview(!mobilePreview)}
              className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5 text-slate-500" />
              <span>{mobilePreview ? 'Desativar Moldura' : 'Moldura Celular'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('agenda')}
              style={{ backgroundColor: profile.primaryColor || '#10b981' }}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-95 shadow-sm cursor-pointer"
            >
              <span>{currentUser ? 'Voltar ao Painel' : 'Acesso da Equipe (Login)'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 sm:px-6">
          {mobilePreview ? (
            <div className="flex justify-center py-2">
              <div className="relative w-full max-w-[420px] rounded-[44px] border-[10px] border-slate-900 bg-[#F8FAFC] shadow-2xl overflow-hidden ring-1 ring-slate-300">
                <div className="absolute top-2 left-1/2 -translate-x-1/2 h-4 w-28 bg-slate-900 rounded-full z-30 flex items-center justify-center">
                  <div className="h-1.5 w-10 bg-slate-800 rounded-full" />
                </div>
                <div className="pt-7 max-h-[820px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300">
                  <PublicBookingView
                    profile={profile}
                    services={services}
                    professionals={professionals}
                    businessHours={businessHours}
                    scheduleBlocks={scheduleBlocks}
                    appointments={appointments}
                    onBookAppointment={handleBookFromPublic}
                    onGoToDashboard={() => setCurrentTab('agenda')}
                    isMobilePreviewWrapper={true}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="py-2">
              <PublicBookingView
                profile={profile}
                services={services}
                professionals={professionals}
                businessHours={businessHours}
                scheduleBlocks={scheduleBlocks}
                appointments={appointments}
                onBookAppointment={handleBookFromPublic}
                onGoToDashboard={() => setCurrentTab('agenda')}
                isMobilePreviewWrapper={false}
              />
            </div>
          )}
        </main>
      </div>
    );
  }

  // 2. UNAUTHENTICATED LOGIN SCREEN
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans selection:bg-emerald-500/15 selection:text-emerald-800">
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-white px-4 py-3 text-xs font-semibold text-slate-900 shadow-xl animate-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Minimal header with brand and link to public page */}
        <header className="w-full border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md px-4 py-3.5 flex items-center justify-between">
          <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 font-extrabold text-sm">
                AF
              </div>
              <span className="font-extrabold text-base tracking-tight text-slate-900">AgendaFlow</span>
              <span className="rounded-md bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-bold text-slate-600">
                Acesso Restrito
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCurrentTab('cliente')}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-600 transition-colors cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Página de Agendamento</span>
            </button>
          </div>
        </header>

        {/* Pure Login View */}
        <main className="flex-1 flex items-center justify-center px-4 py-6">
          <AuthGateway
            onQuickLogin={(acc) => handleLogin(acc)}
            onGoToPublicBooking={() => setCurrentTab('cliente')}
            sessionExpiredMessage={sessionExpiredNotice}
            onDismissSessionNotice={() => setSessionExpiredNotice(null)}
          />
        </main>
      </div>
    );
  }

  // 3. AUTHENTICATED DASHBOARD WITH APP SIDEBAR
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row font-sans selection:bg-emerald-500/15 selection:text-emerald-800">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-white px-4 py-3 text-xs font-semibold text-slate-900 shadow-xl animate-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Sidebar (Desktop fixed left, Mobile drawer & header) */}
      <AppSidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        profile={profile}
        pendingCount={pendingCount}
        mobilePreview={mobilePreview}
        setMobilePreview={setMobilePreview}
        onResetData={handleResetData}
        onOpenSalonModal={() => setIsSalonModalOpen(true)}
        professionalsCount={professionals.filter((p) => p.isActive).length}
        user={currentUser}
        subscription={subscription}
        onOpenAuthModal={() => {
          setAuthModalInitialMode('LOGIN');
          setIsAuthModalOpen(true);
        }}
        onOpenSubscriptionModal={() => setIsSubscriptionModalOpen(true)}
        onOpenBrandModal={() => setIsBrandModalOpen(true)}
        onOpenSuperAdminModal={() => handleSetSuperAdminModalOpen(true)}
        onLogout={handleLogout}
        salonsCount={salons.length}
        salons={salons}
        onSwitchSalon={handleSwitchSalon}
      />

      {/* Main Content Area with Dynamic Top Command Header */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#F8FAFC]">
        {/* Dynamic Desktop Command Topbar */}
        <header className="hidden lg:flex items-center justify-between border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xl px-8 py-3.5 sticky top-0 z-20">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 rounded-full shrink-0 shadow-sm"
                style={{ backgroundColor: profile.primaryColor || '#10b981' }}
              />
              <span className="text-sm font-extrabold text-slate-900 truncate">
                {profile.businessName}
              </span>
              <span className="rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {profile.businessType || profile.profession}
              </span>
              {profile.city && (
                <span className="hidden xl:inline-flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3 w-3 text-slate-400" />
                  <span>{profile.city}</span>
                </span>
              )}
            </div>

            {/* Quick 1-Click Salon Switcher Pills */}
            {salons.length > 1 && currentUser?.role !== 'PROFISSIONAL' && (
              <div className="hidden 2xl:flex items-center gap-1.5 pl-3 border-l border-[#E2E8F0]">
                {salons.map((s) => {
                  const isActiveSalon = s.id === profile.id;
                  const sColor = s.primaryColor || '#10b981';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSwitchSalon(s.id)}
                      style={
                        isActiveSalon
                          ? {
                              backgroundColor: `${sColor}15`,
                              borderColor: `${sColor}50`,
                              color: '#0F172A',
                            }
                          : undefined
                      }
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        isActiveSalon
                          ? 'shadow-xs font-bold'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: sColor }}
                      />
                      <span className="max-w-[130px] truncate">{s.businessName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {currentUser?.role === 'SUPER_ADMIN' && (
              <button
                type="button"
                onClick={() => handleSetSuperAdminModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-700 transition-colors cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5 text-amber-600" />
                <span>Painel Master</span>
              </button>
            )}

            {currentUser?.role !== 'PROFISSIONAL' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsBrandModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  title="Personalizar cores e logotipo deste salão"
                >
                  <Palette
                    className="h-3.5 w-3.5"
                    style={{ color: profile.primaryColor || '#10b981' }}
                  />
                  <span>Cores & Marca</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsSalonModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5 text-slate-500" />
                  <span>Unidades ({salons.length})</span>
                </button>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 max-w-[1600px] w-full mx-auto">
          {/* TAB: AGENDA & TRIAGEM */}
          {currentTab === 'agenda' && (
            <AppointmentsManager
              appointments={appointments}
              services={services}
              professionals={professionals}
              profile={profile}
              currentUser={currentUser}
              businessHours={businessHours}
              scheduleBlocks={scheduleBlocks}
              onUpdateStatus={handleUpdateAppointmentStatus}
              onOpenCheckout={handleOpenCheckout}
              onAddManualAppointment={handleAddManualAppointment}
              onGenerateDemoAppointments={handleGenerateDemoAppointments}
              onRefreshAppointments={() => {
                setAppointments(StorageService.getAppointments(profile.id));
              }}
            />
          )}

          {/* TAB: EQUIPE & PROFISSIONAIS */}
          {currentTab === 'equipe' && (
            <TeamManager
              professionals={professionals}
              services={services}
              appointments={appointments}
              profile={profile}
              currentUser={currentUser}
              onSaveProfessionals={(updatedProfs) => {
                const prevIds = new Set(professionals.map((p) => p.id));
                const nextIds = new Set(updatedProfs.map((p) => p.id));
                professionals.forEach((p) => {
                  if (!nextIds.has(p.id)) {
                    ApiService.deleteProfessional(p.id);
                  }
                });
                updatedProfs.forEach((p) => {
                  const prev = professionals.find((old) => old.id === p.id);
                  if (!prevIds.has(p.id) || JSON.stringify(prev) !== JSON.stringify(p)) {
                    ApiService.saveProfessional({ ...p, salonId: p.salonId || profile.id });
                  }
                });
                setProfessionals(updatedProfs);
                showToast('Equipe de profissionais atualizada com sucesso!');
              }}
            />
          )}

          {/* TAB: FLUXO DE CAIXA */}
          {currentTab === 'financeiro' && (
            <FinancialDashboard
              transactions={transactions}
              appointments={appointments}
              professionals={professionals}
              salonProfile={profile}
              currentUser={currentUser}
              primaryColor={profile.primaryColor}
              onAddTransaction={(tx) => {
                const newTx: Transaction = {
                  ...tx,
                  salonId: profile.id,
                  id: `trx_${Date.now()}`,
                  createdAt: new Date().toISOString(),
                  status: 'ATIVO',
                };
                setTransactions((prev) => [newTx, ...prev]);
                ApiService.createTransaction(newTx);
                showToast('Lançamento registrado com sucesso!');
              }}
              onReverseTransaction={async (id, reason) => {
                const res = await ApiService.reverseTransaction(
                  id,
                  reason,
                  currentUser?.name || currentUser?.email || 'Gestor'
                );
                const reversedAt = res.transaction?.reversedAt || new Date().toISOString();
                const reversedBy =
                  res.transaction?.reversedBy || currentUser?.name || 'Gestor';
                const linkedAppId = res.transaction?.appointmentId;

                setTransactions((prev) =>
                  prev.map((t) =>
                    t.id === id || (linkedAppId && t.appointmentId === linkedAppId)
                      ? {
                          ...t,
                          status: 'ESTORNADO',
                          reversedAt,
                          reversedBy,
                          reversalReason: reason,
                        }
                      : t
                  )
                );

                if (linkedAppId) {
                  setAppointments((prev) =>
                    prev.map((a) =>
                      a.id === linkedAppId && a.status === 'CONCLUIDO'
                        ? {
                            ...a,
                            status: 'CONFIRMADO',
                            completedAt: undefined,
                            transactionId: undefined,
                          }
                        : a
                    )
                  );
                }

                showToast(
                  res.message ||
                    'Lançamento estornado com sucesso e registrado na trilha de auditoria!'
                );
              }}
            />
          )}

          {/* TAB: GRADE & BLOQUEIOS */}
          {currentTab === 'grade' && (
            <ScheduleSettings
              businessHours={businessHours}
              scheduleBlocks={scheduleBlocks}
              profile={profile}
              currentUser={currentUser}
              primaryColor={profile.primaryColor}
              onSaveBusinessHours={(hours) => {
                setBusinessHours(hours);
                ApiService.saveBusinessHours(hours);
                showToast('Grade semanal atualizada com sucesso!');
              }}
              onAddScheduleBlock={(block) => {
                const newBlock: ScheduleBlock = {
                  ...block,
                  salonId: profile.id,
                  id: `blk_${Date.now()}`,
                };
                setScheduleBlocks((prev) => [newBlock, ...prev]);
                ApiService.saveScheduleBlock(newBlock);
                showToast('Bloqueio pontual registrado! Horários removidos da grade.');
              }}
              onDeleteScheduleBlock={(id) => {
                setScheduleBlocks((prev) => prev.filter((b) => b.id !== id));
                ApiService.deleteScheduleBlock(id);
                showToast('Bloqueio removido.');
              }}
            />
          )}

          {/* TAB: WHATSAPP & AUTOMAÇÃO (Exclusiva para SUPER_ADMIN, ADMIN e ASSINANTE) */}
          {currentTab === 'whatsapp' && currentUser?.role !== 'PROFISSIONAL' && (
            <WhatsAppHub
              profile={profile}
              currentUser={currentUser}
              primaryColor={profile.primaryColor}
              secondaryColor={profile.secondaryColor}
              onUpdateProfile={(updatedSalon) => {
                StorageService.saveProfile(updatedSalon, currentUser);
                setProfile(updatedSalon);
                setSalons(StorageService.getSalonsForUser(currentUser));
              }}
            />
          )}

          {/* TAB: SERVIÇOS */}
          {currentTab === 'servicos' && (
            <ServicesCatalog
              services={services}
              profile={profile}
              currentUser={currentUser}
              primaryColor={profile.primaryColor}
              onSaveService={(service) => {
                const serviceWithSalon: ServiceItem = {
                  ...service,
                  salonId: profile.id,
                };
                setServices((prev) => {
                  const exists = prev.some((s) => s.id === serviceWithSalon.id);
                  if (exists) {
                    return prev.map((s) => (s.id === serviceWithSalon.id ? serviceWithSalon : s));
                  }
                  return [...prev, serviceWithSalon];
                });
                ApiService.saveService(serviceWithSalon);
                showToast('Serviço salvo com sucesso!');
              }}
              onDeleteService={(id) => {
                setServices((prev) => prev.filter((s) => s.id !== id));
                ApiService.deleteService(id);
                showToast('Serviço excluído.');
              }}
            />
          )}
        </main>
      </div>

      {/* Checkout Modal (Fechamento de Atendimento & Caixa) */}
      <CheckoutModal
        appointment={checkoutAppointment}
        professionals={professionals}
        isOpen={isCheckoutOpen}
        primaryColor={profile.primaryColor}
        onClose={() => {
          setIsCheckoutOpen(false);
          setCheckoutAppointment(null);
        }}
        onCompleteCheckout={handleCompleteCheckout}
      />

      {/* Salon Registration & Switcher Modal */}
      <SalonRegisterModal
        isOpen={isSalonModalOpen}
        onClose={() => setIsSalonModalOpen(false)}
        salons={salons}
        currentSalon={profile}
        user={currentUser}
        onSwitchSalon={handleSwitchSalon}
        onCreateSalon={handleCreateSalon}
        onUpdateSalon={handleUpdateSalon}
      />

      {/* SaaS Authentication Modal (Login / Sign up) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onLoginSuccess={handleLogin}
        onLogout={handleLogout}
        initialMode={authModalInitialMode}
      />

      {/* SaaS Subscription & Billing Modal */}
      <SubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
        subscription={subscription}
        salonsCount={salons.length}
        professionalsCount={professionals.filter((p) => p.isActive).length}
        user={currentUser}
        onOpenSuperAdmin={() => handleSetSuperAdminModalOpen(true)}
        onUpdateSubscription={(updatedSub) => setSubscription(updatedSub)}
        onOpenSalonModal={() => {
          setIsSubscriptionModalOpen(false);
          setIsSalonModalOpen(true);
        }}
        onOpenTeamModal={() => {
          setIsSubscriptionModalOpen(false);
          setCurrentTab('equipe');
        }}
      />

      {/* Brand Visual Identity & Colors Modal */}
      <BrandSettingsModal
        isOpen={isBrandModalOpen}
        onClose={() => setIsBrandModalOpen(false)}
        salon={profile}
        onSaveBrand={handleSaveBrand}
      />

      {/* SaaS Creator / Super Admin Backoffice Modal */}
      <SuperAdminModal
        isOpen={isSuperAdminModalOpen}
        onClose={() => handleSetSuperAdminModalOpen(false)}
        currentUser={currentUser}
        onSettingsUpdated={(updatedSettings) => {
          setSubscription((prev) => ({
            ...prev,
            pricing: updatedSettings.pricing,
          }));
          showToast('Configurações globais salvas com sucesso pelo Criador!');
        }}
      />
    </div>
  );
}
