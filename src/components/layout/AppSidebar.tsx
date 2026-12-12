import React, { useState } from 'react';
import {
  Calendar,
  DollarSign,
  Clock,
  Sparkles,
  ExternalLink,
  Users,
  Store,
  ChevronDown,
  Palette,
  CreditCard,
  LogOut,
  Shield,
  Menu,
  X,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Link2,
  MessageCircle,
} from 'lucide-react';
import { UserProfile, UserAccount, SubscriptionDetails } from '../../types';
import { StorageService } from '../../lib/storage';

export type DashboardTab =
  | 'agenda'
  | 'financeiro'
  | 'grade'
  | 'whatsapp'
  | 'servicos'
  | 'equipe'
  | 'cliente';

interface AppSidebarProps {
  currentTab: DashboardTab;
  setCurrentTab: (tab: DashboardTab) => void;
  profile: UserProfile;
  pendingCount: number;
  mobilePreview: boolean;
  setMobilePreview: (val: boolean) => void;
  onResetData: () => void;
  onOpenSalonModal?: () => void;
  professionalsCount?: number;
  user: UserAccount | null;
  subscription?: SubscriptionDetails;
  onOpenAuthModal?: () => void;
  onOpenSubscriptionModal?: () => void;
  onOpenBrandModal?: () => void;
  onOpenSuperAdminModal?: () => void;
  onLogout?: () => void;
  salonsCount?: number;
  salons?: UserProfile[];
  onSwitchSalon?: (salonId: string) => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentTab,
  setCurrentTab,
  profile,
  pendingCount,
  onOpenSalonModal,
  professionalsCount = 1,
  user,
  subscription,
  onOpenSubscriptionModal,
  onOpenBrandModal,
  onOpenSuperAdminModal,
  onLogout,
  salonsCount = 1,
  salons = [],
  onSwitchSalon,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [salonMenuOpen, setSalonMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const primaryColor = profile.primaryColor || '#10b981';
  const isProfessional = user?.role === 'PROFISSIONAL';
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const currentCost = subscription
    ? StorageService.calculateSaaSCost(salonsCount, professionalsCount, subscription.pricing)
    : { totalMonthly: 49.9 };

  const publicUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/#${profile.slug}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const navItems = [
    {
      id: 'agenda' as const,
      label: 'Agenda & Triagem',
      icon: Calendar,
      badge: pendingCount > 0 ? pendingCount : null,
      badgeColor: 'bg-amber-500 text-white font-bold',
      visible: true,
    },
    {
      id: 'equipe' as const,
      label: 'Equipe',
      icon: Users,
      badge: professionalsCount > 0 ? professionalsCount : null,
      badgeColor: 'bg-[#F1F5F9] text-slate-700 border border-[#E2E8F0]',
      visible: true,
    },
    {
      id: 'financeiro' as const,
      label: 'Fluxo de Caixa',
      icon: DollarSign,
      visible: !isProfessional,
    },
    {
      id: 'grade' as const,
      label: 'Grade & Bloqueios',
      icon: Clock,
      visible: true,
    },
    {
      id: 'whatsapp' as const,
      label: 'WhatsApp',
      icon: MessageCircle,
      badge: profile.whatsappStatus === 'OPEN' || profile.whatsappConnected ? '●' : null,
      badgeColor: 'bg-emerald-50 text-emerald-600 border border-emerald-200 font-extrabold',
      visible: !isProfessional,
    },
    {
      id: 'servicos' as const,
      label: 'Serviços',
      icon: Sparkles,
      visible: true,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E2E8F0] text-slate-700 transition-all duration-300">
      {/* Top: Salon Branding & Switcher */}
      <div className="p-4 border-b border-[#E2E8F0] relative">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.businessName}
                className="h-10 w-10 shrink-0 rounded-xl object-cover border-2 shadow-xs transition-transform hover:scale-105"
                style={{ borderColor: primaryColor }}
              />
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-bold shadow-xs"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  borderColor: `${primaryColor}40`,
                  color: primaryColor,
                }}
              >
                <Sparkles className="h-5 w-5" />
              </div>
            )}

            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm tracking-tight text-slate-900 truncate">
                    AgendaFlow
                  </span>
                  <span
                    className="rounded px-1.5 py-0.2 text-[9px] font-bold border shrink-0"
                    style={{
                      backgroundColor: `${primaryColor}15`,
                      borderColor: `${primaryColor}40`,
                      color: primaryColor,
                    }}
                  >
                    PRO
                  </span>
                </div>

                <div className="flex items-center gap-1 mt-0.5">
                  <Store className="h-3 w-3 shrink-0" style={{ color: primaryColor }} />
                  <p className="text-xs text-slate-700 font-semibold truncate" title={profile.businessName}>
                    {profile.businessName}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Collapse/Expand Button (Desktop) */}
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-slate-500 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer"
            title={isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Salon Branch Switcher or Role Tag */}
        {!isCollapsed && (
          <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between relative">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                isSuperAdmin
                  ? 'bg-amber-500/15 text-amber-700 border border-amber-500/30'
                  : isProfessional
                  ? 'bg-blue-500/10 text-blue-700 border border-blue-500/30'
                  : 'border'
              }`}
              style={
                !isSuperAdmin && !isProfessional
                  ? {
                      backgroundColor: `${primaryColor}15`,
                      borderColor: `${primaryColor}35`,
                      color: primaryColor,
                    }
                  : undefined
              }
            >
              {isSuperAdmin
                ? '👑 Criador da Plataforma'
                : isProfessional
                ? '✂️ Equipe Profissional'
                : '🏢 Proprietário(a)'}
            </span>

            {!isProfessional && (
              <button
                type="button"
                onClick={() => setSalonMenuOpen(!salonMenuOpen)}
                className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1 transition-colors flex items-center gap-1 cursor-pointer"
                title="Alternar rapidamente entre salões"
              >
                <span>Salões ({salonsCount})</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${salonMenuOpen ? 'rotate-180' : ''}`} />
              </button>
            )}

            {/* Quick Inline Salon Switcher Dropdown */}
            {salonMenuOpen && salons.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Alternar Unidade Ativa
                </p>
                {salons.map((s) => {
                  const isCurrent = s.id === profile.id;
                  const sColor = s.primaryColor || '#10b981';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSalonMenuOpen(false);
                        if (onSwitchSalon) onSwitchSalon(s.id);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#F1F5F9] text-slate-900 font-bold border border-[#E2E8F0]'
                          : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: sColor }}
                        />
                        <span className="truncate">{s.businessName}</span>
                      </div>
                      {isCurrent && <Check className="h-3.5 w-3.5 shrink-0" style={{ color: sColor }} />}
                    </button>
                  );
                })}
                {onOpenSalonModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setSalonMenuOpen(false);
                      onOpenSalonModal();
                    }}
                    className="w-full mt-1 pt-1.5 border-t border-[#E2E8F0] flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    style={{ color: primaryColor }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Gerenciar / Nova Filial</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Menu */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          {!isCollapsed && (
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Navegação do Sistema
            </p>
          )}
          <nav className="space-y-1">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`sidebar-${item.id}-tab`}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => {
                      setCurrentTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    style={
                      isActive
                        ? {
                            backgroundColor: `${primaryColor}14`,
                            borderColor: `${primaryColor}40`,
                            color: '#0F172A',
                          }
                        : {}
                    }
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } rounded-xl py-2.5 text-xs font-semibold border transition-all cursor-pointer ${
                      isActive
                        ? 'shadow-2xs font-bold'
                        : 'border-transparent text-slate-600 hover:bg-[#F1F5F9] hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{ color: isActive ? primaryColor : undefined }}
                      />
                      {!isCollapsed && <span>{item.label}</span>}
                    </div>

                    {!isCollapsed && item.badge !== null && item.badge !== undefined && (
                      <span
                        className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[10px] tabular-nums ${
                          item.badgeColor || 'bg-[#F1F5F9] text-slate-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>
        </div>
      </div>

      {/* Bottom: Single Card "Link Público do Cliente" + User Profile */}
      <div className="p-3 border-t border-[#E2E8F0] space-y-3 relative">
        {/* ONLY ONE Link Público do Cliente Card at the base of the Sidebar */}
        {!isCollapsed ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                <span className="text-[11px] font-extrabold text-slate-900">
                  Link Público do Cliente
                </span>
              </div>
              <span className="h-2 w-2 rounded-full bg-emerald-500" title="Online" />
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-mono text-slate-600 truncate select-all">
              {publicUrl}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] py-1.5 px-2 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span className="text-emerald-700">Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span>Copiar URL</span>
                  </>
                )}
              </button>

              <button
                id="sidebar-cliente-tab"
                type="button"
                onClick={() => {
                  setCurrentTab('cliente');
                  setMobileMenuOpen(false);
                }}
                style={{
                  backgroundColor: primaryColor,
                  color: '#ffffff',
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl py-1.5 px-2 text-[11px] font-bold shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Abrir Bio</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            id="sidebar-cliente-tab"
            type="button"
            title="Link Público do Cliente"
            onClick={() => {
              setCurrentTab('cliente');
              setMobileMenuOpen(false);
            }}
            style={{
              backgroundColor: `${primaryColor}15`,
              color: primaryColor,
              borderColor: `${primaryColor}35`,
            }}
            className="w-full flex items-center justify-center rounded-xl border p-2.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
          </button>
        )}

        {/* Profile Dropdown Popup Menu */}
        {userMenuOpen && (
          <div
            id="sidebar-user-dropdown"
            className="absolute bottom-full left-3 right-3 mb-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1"
          >
            <div className="p-2 border-b border-[#E2E8F0]">
              <p className="text-xs font-bold text-slate-900 truncate">{user?.name || profile.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{user?.email || profile.email}</p>
            </div>

            {!isProfessional && onOpenBrandModal && (
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onOpenBrandModal();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Palette className="h-4 w-4" style={{ color: primaryColor }} />
                <span>Identidade Visual (Cores & Logo)</span>
              </button>
            )}

            {!isProfessional && onOpenSubscriptionModal && (
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onOpenSubscriptionModal();
                }}
                className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] hover:text-slate-900 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                  <span>Minha Assinatura</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-500/10 px-1.5 py-0.5 rounded tabular-nums">
                  R$ {currentCost.totalMonthly.toFixed(2).replace('.', ',')}
                </span>
              </button>
            )}

            {isSuperAdmin && onOpenSuperAdminModal && (
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onOpenSuperAdminModal();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-amber-800 bg-amber-500/15 hover:bg-amber-500/25 transition-colors cursor-pointer"
              >
                <Shield className="h-4 w-4 text-amber-600" />
                <span>Painel do Criador (SaaS)</span>
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors pt-1 border-t border-[#E2E8F0] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sair da Conta</span>
              </button>
            )}
          </div>
        )}

        {/* Profile button trigger */}
        <button
          type="button"
          id="sidebar-profile-trigger"
          title={isCollapsed ? `${user?.name || profile.name}` : undefined}
          onClick={() => setUserMenuOpen(!userMenuOpen)}
          className={`w-full flex items-center ${
            isCollapsed ? 'justify-center p-2' : 'justify-between p-2'
          } rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-slate-300 hover:bg-[#F1F5F9] transition-all text-left cursor-pointer`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg font-bold text-xs shrink-0 ${
                isSuperAdmin
                  ? 'bg-amber-500/20 text-amber-800'
                  : isProfessional
                  ? 'bg-blue-500/15 text-blue-700'
                  : ''
              }`}
              style={
                !isSuperAdmin && !isProfessional
                  ? { backgroundColor: `${primaryColor}20`, color: primaryColor }
                  : undefined
              }
            >
              {(user?.name || profile.name).slice(0, 2).toUpperCase()}
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {user?.name || profile.name}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  {isProfessional ? 'Profissional' : isSuperAdmin ? 'Super Admin' : 'Proprietário'}
                </p>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                userMenuOpen ? 'rotate-180 text-slate-900' : ''
              }`}
            />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:flex ${
          isCollapsed ? 'w-20' : 'w-68'
        } shrink-0 flex-col h-screen sticky top-0 z-30 transition-all duration-300`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between border-b border-[#E2E8F0] bg-white/95 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2 text-slate-700 hover:bg-[#F1F5F9]"
            aria-label="Abrir Menu Lateral"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.businessName}
                className="h-8 w-8 rounded-lg object-cover border"
                style={{ borderColor: primaryColor }}
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg border font-bold text-xs"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  borderColor: `${primaryColor}40`,
                  color: primaryColor,
                }}
              >
                <Sparkles className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate max-w-[140px] sm:max-w-[200px]">
                {profile.businessName}
              </p>
              <p className="text-[10px] text-slate-500">
                {currentTab === 'agenda'
                  ? 'Agenda & Triagem'
                  : currentTab === 'equipe'
                  ? 'Equipe'
                  : currentTab === 'financeiro'
                  ? 'Fluxo de Caixa'
                  : currentTab === 'grade'
                  ? 'Grade & Bloqueios'
                  : currentTab === 'whatsapp'
                  ? 'WhatsApp & Automação'
                  : currentTab === 'servicos'
                  ? 'Serviços'
                  : 'Página Pública'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pendingCount > 0 && currentTab !== 'agenda' && (
            <button
              onClick={() => setCurrentTab('agenda')}
              className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 text-[11px] font-bold text-amber-800"
            >
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{pendingCount} pendente(s)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCurrentTab(currentTab === 'cliente' ? 'agenda' : 'cliente')}
            style={{ backgroundColor: `${primaryColor}15`, color: primaryColor, borderColor: `${primaryColor}35` }}
            className="rounded-lg px-2.5 py-1.5 text-xs font-bold border"
          >
            {currentTab === 'cliente' ? 'Painel' : 'Bio'}
          </button>
        </div>
      </header>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-4/5 max-w-xs h-full z-10 shadow-2xl animate-in slide-in-from-left duration-200">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3 right-3 z-20 rounded-lg bg-[#F1F5F9] p-1.5 text-slate-600 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
