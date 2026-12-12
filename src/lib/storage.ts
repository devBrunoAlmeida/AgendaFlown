import {
  UserProfile,
  BusinessHour,
  ScheduleBlock,
  ServiceItem,
  Appointment,
  Transaction,
  Professional,
  UserAccount,
  SubscriptionDetails,
  SubscriptionPlanPricing,
  BillingInvoice,
  SavedClientInfo,
  DailyCashClosing,
  PlatformSettings,
  DiscountVoucher,
} from '../types';

const STORAGE_KEYS = {
  SALONS: 'agendaflow_salons_v2',
  CURRENT_SALON_ID: 'agendaflow_current_salon_id_v2',
  PROFILE: 'agendaflow_profile_v2',
  PROFESSIONALS: 'agendaflow_professionals_v2',
  BUSINESS_HOURS: 'agendaflow_business_hours_v2',
  BLOCKS: 'agendaflow_blocks_v2',
  SERVICES: 'agendaflow_services_v2',
  APPOINTMENTS: 'agendaflow_appointments_v2',
  TRANSACTIONS: 'agendaflow_transactions_v2',
  ACCOUNTS: 'agendaflow_accounts_v2',
  CURRENT_USER: 'agendaflow_current_user_v2',
  AUTH_TOKEN: 'agendaflow_jwt_token',
  SUBSCRIPTION: 'agendaflow_subscription_v2',
  SAVED_CLIENT: 'agendaflow_saved_client_v2',
  DAILY_CLOSINGS: 'agendaflow_daily_closings_v2',
  PLATFORM_SETTINGS: 'agendaflow_platform_settings_v2',
  VOUCHERS: 'agendaflow_vouchers_v2',
};

// Conta inicial vazia para repositório público (sem credenciais ou senhas hardcoded)
export const seedAccounts: UserAccount[] = [];

// Cupons iniciais vazios (cadastrados sob demanda pelo administrador)
export const seedVouchers: DiscountVoucher[] = [];

// Configuração global padrão da plataforma (valores genéricos de demonstração)
export const seedPlatformSettings: PlatformSettings = {
  saasName: 'AgendaFlown Multi-Salão',
  creatorEmail: 'contato@exemplo.com',
  trialPeriodDays: 14,
  trialEnabled: true,
  billingCycleDays: 30,
  pricing: {
    basePrice: 49.9,
    includedSalons: 1,
    includedProfessionals: 1,
    extraSalonPrice: 39.9,
    extraProfessionalPrice: 19.9,
  },
  vouchers: seedVouchers,
};

// Configuração padrão de assinatura SaaS
export const seedSubscription: SubscriptionDetails = {
  status: 'ATIVA',
  tierName: 'Plano AgendaFlown Pro Multi-Salão',
  renewsAt: '2026-12-31',
  pricing: {
    basePrice: 49.9,
    includedSalons: 1,
    includedProfessionals: 1,
    extraSalonPrice: 39.9,
    extraProfessionalPrice: 19.9,
  },
  paymentMethod: 'PIX',
  invoices: [],
};

// Fallback mínimo genérico para tipagem de estabelecimento inicial
export const seedSalons: UserProfile[] = [
  {
    id: 'salon_principal',
    name: 'Equipe Demo',
    businessName: 'Estúdio Demo',
    businessType: 'Salão & Estética',
    slug: 'estudio-demo',
    profession: 'Gestão & Atendimento',
    phone: '11900000000',
    email: 'contato@exemplo.com',
    address: 'Rua Exemplo, 100 - Centro',
    city: 'São Paulo - SP',
    avatarUrl: '',
    bio: 'Agende seu horário online de forma rápida e prática.',
    pixKey: 'contato@exemplo.com',
    primaryColor: '#10b981',
    secondaryColor: '#047857',
  },
];

// Lista inicial de profissionais vazia (sem dados mockados)
export const seedProfessionals: Professional[] = [];

export const seedBusinessHours: BusinessHour[] = [
  { id: 'bh_0', dayOfWeek: 0, isOpen: false, startTime: '09:00', endTime: '18:00', hasBreak: false },
  { id: 'bh_1', dayOfWeek: 1, isOpen: true, startTime: '09:00', endTime: '18:00', hasBreak: true, breakStart: '12:00', breakEnd: '13:00' },
  { id: 'bh_2', dayOfWeek: 2, isOpen: true, startTime: '09:00', endTime: '18:00', hasBreak: true, breakStart: '12:00', breakEnd: '13:00' },
  { id: 'bh_3', dayOfWeek: 3, isOpen: true, startTime: '09:00', endTime: '18:00', hasBreak: true, breakStart: '12:00', breakEnd: '13:00' },
  { id: 'bh_4', dayOfWeek: 4, isOpen: true, startTime: '09:00', endTime: '18:00', hasBreak: true, breakStart: '12:00', breakEnd: '13:00' },
  { id: 'bh_5', dayOfWeek: 5, isOpen: true, startTime: '09:00', endTime: '18:00', hasBreak: true, breakStart: '12:00', breakEnd: '13:00' },
  { id: 'bh_6', dayOfWeek: 6, isOpen: true, startTime: '09:00', endTime: '14:00', hasBreak: false },
];

export const seedServices: (ServiceItem & { salonId?: string })[] = [
  {
    id: "srv_1",
    name: "Atendimento Especializado",
    description: "Atendimento completo e personalizado com horário reservado e biossegurança.",
    durationMinutes: 60,
    price: 120,
    category: "Geral",
    isActive: true,
    color: "#10b981",
    salonId: "salon_principal",
  },
  {
    id: "srv_2",
    name: "Avaliação & Procedimento",
    description: "Avaliação personalizada e definição do plano de atendimento ideal.",
    durationMinutes: 30,
    price: 80,
    category: "Geral",
    isActive: true,
    color: "#047857",
    salonId: "salon_principal",
  },
];

export const seedScheduleBlocks: ScheduleBlock[] = [];

export const seedAppointments: Appointment[] = [];

export const seedTransactions: Transaction[] = [];

export const seedDailyClosings: DailyCashClosing[] = [];

export const StorageService = {
  getAllSalons(): UserProfile[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SALONS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.SALONS, JSON.stringify(seedSalons));
    return seedSalons;
  },

  // Retorna os salões estritamente autorizados para o usuário logado
  getSalons(user?: UserAccount | null): UserProfile[] {
    const activeUser = user !== undefined ? user : this.getCurrentUser();
    return this.getSalonsForUser(activeUser);
  },

  getSalonsForUser(user?: UserAccount | null): UserProfile[] {
    const all = this.getAllSalons();
    if (!user) {
      return all;
    }

    // SUPER_ADMIN (Criador da plataforma) possui visão global
    if (user.role === 'SUPER_ADMIN') {
      return all;
    }

    // MULTI-TENANCY STRICT: Donos e membros de equipe só acessam o que lhes pertence
    const userSalons = all.filter(
      (s) => s.ownerUserId === user.id || s.id === user.salonId
    );

    // Se um assinante registrado ainda não possui nenhum salão, provisionamos o primeiro sob sua titularidade de forma idempotente e segura (sem recursão)
    if (userSalons.length === 0 && user.role !== 'PROFISSIONAL') {
      const targetSalonId = user.salonId || `salon_${user.id}`;
      const slug = `espaco-${user.id}`;
      const newSalon: UserProfile = {
        id: targetSalonId,
        name: user.name,
        businessName: `Espaço ${user.name}`,
        businessType: 'Salão de Beleza',
        slug,
        profession: `Responsável • Salão de Beleza`,
        phone: user.phone || '11900000000',
        email: user.email,
        address: 'Rua Exemplo, 100',
        city: 'São Paulo - SP',
        avatarUrl: user.avatarUrl || '',
        primaryColor: '#10b981',
        secondaryColor: '#047857',
        ownerUserId: user.id,
        bio: `Bem-vindo(a) ao Espaço ${user.name}! Agende seu atendimento online de forma rápida e prática.`,
        pixKey: user.phone || '11900000000',
      };

      const updatedAll = [newSalon, ...all];
      this.saveSalons(updatedAll);
      localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, newSalon.id);

      if (user.salonId !== newSalon.id) {
        user.salonId = newSalon.id;
        this.setCurrentUser(user);
        const accounts = this.getAccounts().map((a) => (a.id === user.id ? { ...a, salonId: newSalon.id } : a));
        this.saveAccounts(accounts);
      }

      return [newSalon];
    }

    return userSalons;
  },

  saveSalons(salons: UserProfile[]): void {
    localStorage.setItem(STORAGE_KEYS.SALONS, JSON.stringify(salons));
  },

  getCurrentSalon(user?: UserAccount | null): UserProfile {
    const activeUser = user !== undefined ? user : this.getCurrentUser();
    const authorizedSalons = this.getSalonsForUser(activeUser);
    const currentId = localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID);

    if (authorizedSalons.length > 0) {
      const found = authorizedSalons.find((s) => s.id === currentId);
      if (found) return found;

      // Se o currentId guardado pertencia a outro salão que não é do usuário, reseta imediatamente
      localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, authorizedSalons[0].id);
      return authorizedSalons[0];
    }

    // Fallback para visitante público
    const all = this.getAllSalons();
    const publicDefault = all.find((s) => s.id === currentId) || all[0] || seedSalons[0];
    localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, publicDefault.id);
    return publicDefault;
  },

  getProfile(): UserProfile {
    return this.getCurrentSalon();
  },

  saveProfile(profile: UserProfile, user?: UserAccount | null): void {
    const activeUser = user !== undefined ? user : this.getCurrentUser();

    // Verificação de isolamento: não permite salvar salão alheio
    if (activeUser && activeUser.role !== 'SUPER_ADMIN') {
      const isOwner = profile.ownerUserId === activeUser.id || profile.id === activeUser.salonId;
      if (!isOwner) {
        throw new Error('Acesso negado: você não tem permissão para alterar dados deste estabelecimento.');
      }
    }

    const all = this.getAllSalons();
    const index = all.findIndex((s) => s.id === profile.id);
    if (index >= 0) {
      all[index] = profile;
    } else {
      all.push(profile);
    }
    this.saveSalons(all);
    localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, profile.id);
  },

  switchSalon(salonId: string, user?: UserAccount | null): UserProfile {
    const activeUser = user !== undefined ? user : this.getCurrentUser();
    const all = this.getAllSalons();
    const target = all.find((s) => s.id === salonId);

    if (!target) {
      throw new Error(`Salão '${salonId}' não encontrado.`);
    }

    // BLOQUEIO CRÍTICO DE MULTI-TENANCY: Dono de salão NÃO pode acessar salões de outros
    if (activeUser && activeUser.role !== 'SUPER_ADMIN') {
      const isOwner = target.ownerUserId === activeUser.id || target.id === activeUser.salonId;
      if (!isOwner) {
        throw new Error('Acesso negado: você não tem permissão para acessar este estabelecimento.');
      }
    }

    localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, target.id);
    return target;
  },

  createSalon(data: {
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
    ownerUserId?: string;
  }): { salon: UserProfile; professionals: Professional[]; services: ServiceItem[] } {
    const slug = data.businessName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const newSalon: UserProfile = {
      id: `salon_${Date.now()}`,
      name: data.name.trim(),
      businessName: data.businessName.trim(),
      businessType: data.businessType.trim() || 'Salão de Beleza',
      slug: slug || `espaco-${Date.now()}`,
      profession: `Responsável • ${data.businessType}`,
      phone: data.phone.trim(),
      email: data.email?.trim() || '',
      address: data.address.trim(),
      city: data.city.trim(),
      avatarUrl: data.avatarUrl?.trim() || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&h=300&fit=crop&crop=faces',
      primaryColor: data.primaryColor || '#10b981',
      secondaryColor: data.secondaryColor || '#047857',
      ownerUserId: data.ownerUserId,
      bio:
        data.bio?.trim() ||
        `Bem-vindo(a) ao ${data.businessName}! Agende seu atendimento online com nossos profissionais de forma rápida e prática.`,
      pixKey: data.pixKey?.trim() || data.phone.trim(),
    };

    // Automatically create the owner as the first professional
    const ownerProf: Professional = {
      id: `prof_${Date.now()}_owner`,
      name: data.name.trim(),
      role: `Profissional Principal • ${data.businessType}`,
      phone: data.phone.trim(),
      email: data.email?.trim(),
      avatarUrl: data.avatarUrl || 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?w=200&h=200&fit=crop&crop=faces',
      services: ['*'],
      isActive: true,
      color: data.primaryColor || '#10b981',
      bio: 'Atendimento personalizado com foco em excelência e cuidado.',
    };

    // Initial default services based on segment
    let initialServices: ServiceItem[] = [];
    if (data.businessType.toLowerCase().includes('barbearia')) {
      initialServices = [
        {
          id: `srv_${Date.now()}_1`,
          name: 'Corte Degradê / Fade Clássico',
          description: 'Corte completo com acabamento na navalha e finalização.',
          durationMinutes: 45,
          price: 50,
          category: 'Cabelo',
          isActive: true,
          color: '#3b82f6',
        },
        {
          id: `srv_${Date.now()}_2`,
          name: 'Barba com Toalha Quente & Ozônio',
          description: 'Modelagem de barba com esfoliação e hidratação de fios.',
          durationMinutes: 40,
          price: 45,
          category: 'Barba',
          isActive: true,
          color: '#f59e0b',
        },
        {
          id: `srv_${Date.now()}_3`,
          name: 'Combo Completo: Cabelo + Barba + Sobrancelha',
          description: 'Tratamento completo visual com higienização e massagem capilar.',
          durationMinutes: 75,
          price: 85,
          category: 'Combos',
          isActive: true,
          color: '#10b981',
        },
      ];
    } else if (data.businessType.toLowerCase().includes('estética') || data.businessType.toLowerCase().includes('estetica')) {
      initialServices = seedServices;
    } else {
      initialServices = [
        {
          id: `srv_${Date.now()}_1`,
          name: 'Corte & Escova Modelada',
          description: 'Lavagem terapêutica, corte personalizado e escova com finalizador.',
          durationMinutes: 60,
          price: 110,
          category: 'Cabelo',
          isActive: true,
          color: '#ec4899',
        },
        {
          id: `srv_${Date.now()}_2`,
          name: 'Manicure & Pedicure Completa',
          description: 'Cuticulagem e esmaltação tradicional ou com glitter.',
          durationMinutes: 60,
          price: 65,
          category: 'Unhas',
          isActive: true,
          color: '#06b6d4',
        },
        {
          id: `srv_${Date.now()}_3`,
          name: 'Design de Sobrancelhas',
          description: 'Alinhamento facial visagista e remoção com pinça/cera.',
          durationMinutes: 30,
          price: 45,
          category: 'Olhar',
          isActive: true,
          color: '#f59e0b',
        },
      ];
    }

    const allSalons = this.getAllSalons();
    const updatedSalons = [newSalon, ...allSalons];
    this.saveSalons(updatedSalons);
    localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, newSalon.id);

    const profs: Professional[] = [{ ...ownerProf, salonId: newSalon.id }];
    this.saveProfessionals(profs, newSalon.id);
    this.saveServices(initialServices, newSalon.id);

    return { salon: newSalon, professionals: profs, services: initialServices };
  },

  getAllProfessionals(): Professional[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PROFESSIONALS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.PROFESSIONALS, JSON.stringify(seedProfessionals));
    return seedProfessionals;
  },

  getProfessionals(salonId?: string): Professional[] {
    const all = this.getAllProfessionals();
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    return all.filter((p) => (p.salonId || 'salon_principal') === effectiveSalonId);
  },

  saveProfessionals(professionals: Professional[], salonId?: string): void {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllProfessionals();
    const otherSalons = all.filter((p) => (p.salonId || 'salon_principal') !== effectiveSalonId);
    const updated = [...otherSalons, ...professionals.map((p) => ({ ...p, salonId: effectiveSalonId }))];
    localStorage.setItem(STORAGE_KEYS.PROFESSIONALS, JSON.stringify(updated));
  },

  getBusinessHours(): BusinessHour[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.BUSINESS_HOURS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.BUSINESS_HOURS, JSON.stringify(seedBusinessHours));
    return seedBusinessHours;
  },

  saveBusinessHours(hours: BusinessHour[]): void {
    localStorage.setItem(STORAGE_KEYS.BUSINESS_HOURS, JSON.stringify(hours));
  },

  getAllScheduleBlocks(): ScheduleBlock[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.BLOCKS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(seedScheduleBlocks));
    return seedScheduleBlocks;
  },

  getScheduleBlocks(salonId?: string): ScheduleBlock[] {
    const all = this.getAllScheduleBlocks();
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    return all.filter((b) => ((b as any).salonId || 'salon_principal') === effectiveSalonId);
  },

  saveScheduleBlocks(blocks: ScheduleBlock[], salonId?: string): void {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllScheduleBlocks();
    const otherSalons = all.filter((b) => ((b as any).salonId || 'salon_principal') !== effectiveSalonId);
    const updated = [...otherSalons, ...blocks.map((b) => ({ ...b, salonId: effectiveSalonId }))];
    localStorage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(updated));
  },

  getAllServices(): ServiceItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SERVICES);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(seedServices));
    return seedServices;
  },

  getServices(salonId?: string): ServiceItem[] {
    const all = this.getAllServices();
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const filtered = all.filter((s) => ((s as any).salonId || 'salon_principal') === effectiveSalonId);
    if (filtered.length > 0) return filtered;

    const defaults = seedServices;
    const initialized = defaults.map((s, idx) => ({ ...s, id: `srv_${effectiveSalonId}_${idx}`, salonId: effectiveSalonId }));
    this.saveServices(initialized, effectiveSalonId);
    return initialized;
  },

  saveServices(services: ServiceItem[], salonId?: string): void {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllServices();
    const otherSalons = all.filter((s) => ((s as any).salonId || 'salon_principal') !== effectiveSalonId);
    const updated = [...otherSalons, ...services.map((s) => ({ ...s, salonId: effectiveSalonId }))];
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(updated));
  },

  getAllAppointments(): Appointment[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.APPOINTMENTS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(seedAppointments));
    return seedAppointments;
  },

  getAppointments(salonId?: string): Appointment[] {
    const all = this.getAllAppointments();
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    return all.filter((a) => (a.salonId || 'salon_principal') === effectiveSalonId);
  },

  saveAppointments(appointments: Appointment[], salonId?: string): void {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllAppointments();
    const otherSalons = all.filter((a) => (a.salonId || 'salon_principal') !== effectiveSalonId);
    const updated = [...otherSalons, ...appointments.map((a) => ({ ...a, salonId: effectiveSalonId }))];
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(updated));
  },

  getAllTransactions(): Transaction[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(seedTransactions));
    return seedTransactions;
  },

  getTransactions(salonId?: string): Transaction[] {
    const all = this.getAllTransactions();
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    return all.filter((t) => (t.salonId || 'salon_principal') === effectiveSalonId);
  },

  saveTransactions(transactions: Transaction[], salonId?: string): void {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllTransactions();
    const otherSalons = all.filter((t) => (t.salonId || 'salon_principal') !== effectiveSalonId);
    const updated = [...otherSalons, ...transactions.map((t) => ({ ...t, salonId: effectiveSalonId }))];
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
  },

  // SaaS Accounts & Authentication
  getAccounts(): UserAccount[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(seedAccounts));
    return seedAccounts;
  },

  saveAccounts(accounts: UserAccount[]): void {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
  },

  getCurrentUser(): UserAccount | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && parsed.id && parsed.email) {
          return parsed as UserAccount;
        }
      }
    } catch {
      // ignore
    }
    return null;
  },

  setCurrentUser(user: UserAccount | null): void {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  },

  login(email: string, password?: string): UserAccount | null {
    if (!email || !password) return null;
    const cleanEmail = email.toLowerCase().trim();
    const cleanPass = password.trim();

    const accounts = this.getAccounts();
    const found = accounts.find(
      (a) => a.email.toLowerCase().trim() === cleanEmail
    );
    if (found) {
      // Validate password strictly
      if (!found.password || found.password !== cleanPass) {
        return null;
      }
      this.setCurrentUser(found);
      return found;
    }

    // If account not found, reject login
    return null;
  },

  registerOrUpdateProfessionalAccount(prof: Professional, password?: string): UserAccount | null {
    if (!prof.email) return null;
    const accounts = this.getAccounts();
    const existingIndex = accounts.findIndex(
      (a) =>
        a.email.toLowerCase().trim() === prof.email!.toLowerCase().trim() ||
        (a.professionalId && a.professionalId === prof.id)
    );

    const resolvedPassword =
      password?.trim() || (existingIndex >= 0 ? accounts[existingIndex].password : '') || '';

    const accountData: UserAccount = {
      id: existingIndex >= 0 ? accounts[existingIndex].id : `usr_${prof.id}`,
      name: prof.name,
      email: prof.email.trim(),
      password: resolvedPassword,
      role: 'PROFISSIONAL',
      professionalId: prof.id,
      salonId: prof.salonId || 'salon_principal',
      avatarUrl: prof.avatarUrl,
      phone: prof.phone,
      createdAt: existingIndex >= 0 ? accounts[existingIndex].createdAt : new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      accounts[existingIndex] = accountData;
    } else {
      accounts.push(accountData);
    }
    this.saveAccounts(accounts);
    return accountData;
  },

  findAccountByEmail(email: string): UserAccount | null {
    const cleanEmail = email.toLowerCase().trim();
    const accounts = this.getAccounts();
    return accounts.find((a) => a.email.toLowerCase().trim() === cleanEmail) || null;
  },

  updateAccountPassword(email: string, newPassword: string): boolean {
    const cleanEmail = email.toLowerCase().trim();
    const accounts = this.getAccounts();
    const idx = accounts.findIndex(
      (a) => a.email.toLowerCase().trim() === cleanEmail
    );
    if (idx >= 0) {
      accounts[idx].password = newPassword.trim();
      this.saveAccounts(accounts);
      const currentUser = this.getCurrentUser();
      if (currentUser && currentUser.email.toLowerCase().trim() === cleanEmail) {
        currentUser.password = newPassword.trim();
        this.setCurrentUser(currentUser);
      }
      return true;
    }

    const profs = this.getAllProfessionals();
    const prof = profs.find((p) => p.email?.toLowerCase().trim() === cleanEmail);
    if (prof) {
      this.registerOrUpdateProfessionalAccount(prof, newPassword.trim());
      return true;
    }
    return false;
  },

  registerUser(name: string, email: string, password?: string, phone?: string): UserAccount {
    const accounts = this.getAccounts();
    const existing = accounts.find((a) => a.email.toLowerCase().trim() === email.toLowerCase().trim());
    if (existing) {
      throw new Error('Já existe uma conta cadastrada com este e-mail. Por favor, acesse a aba "Entrar" com sua senha.');
    }
    const accountId = `usr_${Date.now()}`;
    const newSalon = this.createSalon({
      name: name.trim(),
      businessName: `Espaço ${name.trim()}`,
      businessType: 'Salão de Beleza',
      phone: phone?.trim() || '11900000000',
      email: email.trim(),
      address: 'Rua Exemplo, 100',
      city: 'São Paulo - SP',
      ownerUserId: accountId,
    });
    const newAccount: UserAccount = {
      id: accountId,
      name: name.trim(),
      email: email.trim(),
      password: password?.trim() || '',
      phone: phone?.trim(),
      role: 'ASSINANTE',
      salonId: newSalon.salon.id,
      avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [...accounts, newAccount];
    this.saveAccounts(updated);
    this.setCurrentUser(newAccount);
    return newAccount;
  },

  clearSession(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    } catch {
      // ignore storage errors
    }
    try {
      sessionStorage.removeItem('agendaflow_super_admin_vault_unlocked');
      sessionStorage.removeItem('agendaflow_super_admin_modal_open');
      sessionStorage.removeItem('agendaflow_super_admin_step_up_token');
    } catch {
      // ignore storage errors
    }
  },

  logout(): void {
    this.clearSession();
  },

  // SaaS Subscription Management & Dynamic Pricing
  getSubscription(): SubscriptionDetails {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SUBSCRIPTION);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.SUBSCRIPTION, JSON.stringify(seedSubscription));
    return seedSubscription;
  },

  saveSubscription(sub: SubscriptionDetails): void {
    localStorage.setItem(STORAGE_KEYS.SUBSCRIPTION, JSON.stringify(sub));
  },

  updateSubscriptionPricing(pricing: SubscriptionPlanPricing): SubscriptionDetails {
    const sub = this.getSubscription();
    sub.pricing = pricing;
    this.saveSubscription(sub);
    return sub;
  },

  calculateSaaSCost(
    salonsCount: number,
    professionalsCount: number,
    customPricing?: SubscriptionPlanPricing
  ) {
    const sub = this.getSubscription();
    const p = customPricing || sub.pricing;

    const extraSalonsCount = Math.max(0, salonsCount - p.includedSalons);
    const extraProfessionalsCount = Math.max(0, professionalsCount - p.includedProfessionals);

    const extraSalonsCost = Number((extraSalonsCount * p.extraSalonPrice).toFixed(2));
    const extraProfessionalsCost = Number((extraProfessionalsCount * p.extraProfessionalPrice).toFixed(2));
    const totalMonthly = Number((p.basePrice + extraSalonsCost + extraProfessionalsCost).toFixed(2));

    return {
      basePrice: p.basePrice,
      includedSalons: p.includedSalons,
      includedProfessionals: p.includedProfessionals,
      extraSalonsCount,
      extraSalonsCost,
      extraSalonRate: p.extraSalonPrice,
      extraProfessionalsCount,
      extraProfessionalsCost,
      extraProfessionalRate: p.extraProfessionalPrice,
      totalMonthly,
    };
  },

  // Platform & Super Admin (Controlled only by the Platform Creator)
  getPlatformSettings(): PlatformSettings {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PLATFORM_SETTINGS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.PLATFORM_SETTINGS, JSON.stringify(seedPlatformSettings));
    return seedPlatformSettings;
  },

  savePlatformSettings(settings: PlatformSettings): void {
    localStorage.setItem(STORAGE_KEYS.PLATFORM_SETTINGS, JSON.stringify(settings));
    // Also sync pricing to subscription
    const sub = this.getSubscription();
    sub.pricing = settings.pricing;
    this.saveSubscription(sub);
  },

  getVouchers(): DiscountVoucher[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.VOUCHERS);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.VOUCHERS, JSON.stringify(seedVouchers));
    return seedVouchers;
  },

  saveVouchers(vouchers: DiscountVoucher[]): void {
    localStorage.setItem(STORAGE_KEYS.VOUCHERS, JSON.stringify(vouchers));
  },

  createVoucher(voucherData: Omit<DiscountVoucher, 'id' | 'createdAt' | 'usedCount'>): DiscountVoucher {
    const vouchers = this.getVouchers();
    const newVoucher: DiscountVoucher = {
      ...voucherData,
      id: `vch_${Date.now()}`,
      code: voucherData.code.trim().toUpperCase(),
      usedCount: 0,
      createdAt: new Date().toISOString(),
    };
    const updated = [newVoucher, ...vouchers];
    this.saveVouchers(updated);
    return newVoucher;
  },

  deleteVoucher(voucherId: string): void {
    const vouchers = this.getVouchers().filter((v) => v.id !== voucherId);
    this.saveVouchers(vouchers);
  },

  toggleVoucherStatus(voucherId: string): DiscountVoucher | null {
    const vouchers = this.getVouchers();
    const idx = vouchers.findIndex((v) => v.id === voucherId);
    if (idx === -1) return null;
    vouchers[idx].isActive = !vouchers[idx].isActive;
    this.saveVouchers(vouchers);
    return vouchers[idx];
  },

  validateAndApplyVoucher(
    code: string,
    currentTotal: number
  ): {
    valid: boolean;
    discountAmount: number;
    finalTotal: number;
    message: string;
    voucher?: DiscountVoucher;
  } {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: 'Código de cupom não informado.',
      };
    }

    const vouchers = this.getVouchers();
    const voucher = vouchers.find((v) => v.code.toUpperCase() === cleanCode);

    if (!voucher) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `Cupom "${cleanCode}" não encontrado.`,
      };
    }

    if (!voucher.isActive) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `O cupom "${cleanCode}" está inativo ou pausado.`,
      };
    }

    if (voucher.maxUses !== undefined && voucher.usedCount >= voucher.maxUses) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `O cupom "${cleanCode}" atingiu o limite máximo de utilizações.`,
      };
    }

    if (voucher.validUntil) {
      const todayYMD = new Date().toISOString().slice(0, 10);
      if (voucher.validUntil < todayYMD) {
        return {
          valid: false,
          discountAmount: 0,
          finalTotal: currentTotal,
          message: `O cupom "${cleanCode}" expirou em ${voucher.validUntil}.`,
        };
      }
    }

    // Calculate discount
    let discountAmount = 0;
    if (voucher.discountType === 'PERCENTAGE') {
      discountAmount = Number(((currentTotal * voucher.discountValue) / 100).toFixed(2));
    } else {
      discountAmount = Number(voucher.discountValue.toFixed(2));
    }

    // Discount cannot exceed current total
    discountAmount = Math.min(discountAmount, currentTotal);
    const finalTotal = Math.max(0, Number((currentTotal - discountAmount).toFixed(2)));

    // Increment used count
    voucher.usedCount += 1;
    this.saveVouchers(vouchers);

    // Update current subscription
    const sub = this.getSubscription();
    sub.appliedVoucherCode = voucher.code;
    sub.discountAmount = discountAmount;
    this.saveSubscription(sub);

    return {
      valid: true,
      discountAmount,
      finalTotal,
      message: `Cupom "${voucher.code}" aplicado com sucesso! Desconto de R$ ${discountAmount.toFixed(2)}.`,
      voucher,
    };
  },

  extendTrialDays(days: number): SubscriptionDetails {
    const sub = this.getSubscription();
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);
    sub.status = 'TESTE_GRATIS';
    sub.trialEndsAt = targetDate.toISOString().slice(0, 10);
    this.saveSubscription(sub);
    return sub;
  },

  // Client Memory & Smart Auto-Fill
  getSavedClient(): SavedClientInfo | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SAVED_CLIENT);
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    return null;
  },

  saveClientProfile(info: {
    name: string;
    phone: string;
    email?: string;
    notes?: string;
    salonId?: string;
  }): SavedClientInfo {
    const existing = this.getSavedClient();
    const cleanPhone = info.phone.replace(/\D/g, '');
    const clientData: SavedClientInfo = {
      name: info.name.trim(),
      phone: cleanPhone,
      email: info.email?.trim() || undefined,
      notes: info.notes?.trim() || undefined,
      lastBookedAt: new Date().toISOString(),
      salonId: info.salonId,
      totalBookings: (existing?.phone === cleanPhone ? (existing.totalBookings || 1) : 0) + 1,
    };
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED_CLIENT, JSON.stringify(clientData));
    } catch {
      // ignore
    }
    return clientData;
  },

  clearSavedClient(): void {
    localStorage.removeItem(STORAGE_KEYS.SAVED_CLIENT);
  },

  findClientByPhone(phoneQuery: string): {
    name: string;
    phone: string;
    email?: string;
    notes?: string;
  } | null {
    const digits = phoneQuery.replace(/\D/g, '');
    if (digits.length < 8) return null;

    // Check device-saved client first
    const saved = this.getSavedClient();
    if (saved && saved.phone.replace(/\D/g, '').includes(digits)) {
      return {
        name: saved.name,
        phone: saved.phone,
        email: saved.email,
        notes: saved.notes,
      };
    }

    // Check all past appointments
    const appointments = this.getAppointments();
    for (const app of appointments) {
      const appDigits = app.clientPhone.replace(/\D/g, '');
      if (appDigits === digits || (digits.length >= 9 && appDigits.includes(digits))) {
        return {
          name: app.clientName,
          phone: app.clientPhone,
          email: app.clientEmail,
          notes: app.notes,
        };
      }
    }

    return null;
  },

  // Daily Cash Register Closing (Fechamento de Caixa Diário)
  getAllDailyClosings(): DailyCashClosing[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.DAILY_CLOSINGS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    localStorage.setItem(STORAGE_KEYS.DAILY_CLOSINGS, JSON.stringify(seedDailyClosings));
    return seedDailyClosings;
  },

  getDailyClosings(salonId?: string): DailyCashClosing[] {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllDailyClosings();
    return all.filter((c) => (c.salonId || 'salon_principal') === effectiveSalonId);
  },

  saveDailyClosing(closing: DailyCashClosing, salonId?: string): DailyCashClosing[] {
    const effectiveSalonId = salonId || closing.salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const closingWithSalon = { ...closing, salonId: effectiveSalonId };
    const all = this.getAllDailyClosings();
    const existingIndex = all.findIndex((c) => c.date === closingWithSalon.date && (c.salonId || 'salon_principal') === effectiveSalonId);
    let updated: DailyCashClosing[];
    if (existingIndex >= 0) {
      updated = [...all];
      updated[existingIndex] = closingWithSalon;
    } else {
      updated = [closingWithSalon, ...all];
    }
    localStorage.setItem(STORAGE_KEYS.DAILY_CLOSINGS, JSON.stringify(updated));
    return updated.filter((c) => (c.salonId || 'salon_principal') === effectiveSalonId);
  },

  deleteDailyClosing(id: string, salonId?: string): DailyCashClosing[] {
    const effectiveSalonId = salonId || localStorage.getItem(STORAGE_KEYS.CURRENT_SALON_ID) || 'salon_principal';
    const all = this.getAllDailyClosings();
    const updated = all.filter((c) => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.DAILY_CLOSINGS, JSON.stringify(updated));
    return updated.filter((c) => (c.salonId || 'salon_principal') === effectiveSalonId);
  },

  getDailyClosingForDate(date: string, salonId?: string): DailyCashClosing | null {
    const closings = this.getDailyClosings(salonId);
    return closings.find((c) => c.date === date) || null;
  },

  resetToDefault(): void {
    localStorage.setItem(STORAGE_KEYS.SALONS, JSON.stringify(seedSalons));
    if (seedSalons[0]) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_SALON_ID, seedSalons[0].id);
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(seedSalons[0]));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_SALON_ID);
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
    }
    localStorage.setItem(STORAGE_KEYS.PROFESSIONALS, JSON.stringify(seedProfessionals));
    localStorage.setItem(STORAGE_KEYS.BUSINESS_HOURS, JSON.stringify(seedBusinessHours));
    localStorage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(seedScheduleBlocks));
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(seedServices));
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(seedAppointments));
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(seedTransactions));
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(seedAccounts));
    localStorage.setItem(STORAGE_KEYS.SUBSCRIPTION, JSON.stringify(seedSubscription));
    localStorage.setItem(STORAGE_KEYS.DAILY_CLOSINGS, JSON.stringify(seedDailyClosings));
    localStorage.setItem(STORAGE_KEYS.VOUCHERS, JSON.stringify(seedVouchers));
    localStorage.setItem(STORAGE_KEYS.PLATFORM_SETTINGS, JSON.stringify(seedPlatformSettings));
    this.clearSession();
  },
};

