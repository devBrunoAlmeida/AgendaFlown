import React, { useState, useMemo } from 'react';
import { Professional, ServiceItem, Appointment, UserProfile, UserAccount } from '../../types';
import { formatBRL } from '../../lib/whatsapp';
import { StorageService } from '../../lib/storage';
import { ApiService } from '../../lib/api';
import {
  Users,
  UserPlus,
  Edit2,
  Trash2,
  Check,
  X,
  Phone,
  Sparkles,
  TrendingUp,
  Lock,
  Key,
} from 'lucide-react';

interface TeamManagerProps {
  professionals: Professional[];
  services: ServiceItem[];
  appointments: Appointment[];
  profile: UserProfile;
  currentUser?: UserAccount | null;
  onSaveProfessionals: (professionals: Professional[]) => void;
}

const COLOR_PRESETS = [
  { label: 'Esmeralda', hex: '#10b981' },
  { label: 'Âmbar', hex: '#f59e0b' },
  { label: 'Roxo Real', hex: '#8b5cf6' },
  { label: 'Azul Celeste', hex: '#3b82f6' },
  { label: 'Rosa Pink', hex: '#ec4899' },
  { label: 'Ciano', hex: '#06b6d4' },
  { label: 'Laranja Quente', hex: '#ea580c' },
  { label: 'Índigo', hex: '#6366f1' },
];

export const TeamManager: React.FC<TeamManagerProps> = ({
  professionals,
  services,
  appointments,
  profile,
  currentUser,
  onSaveProfessionals,
}) => {
  const primaryColor = profile.primaryColor || '#10b981';
  const isProfessional = currentUser?.role === 'PROFISSIONAL';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProf, setEditingProf] = useState<Professional | null>(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0].hex);
  const [allServices, setAllServices] = useState(true);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [serviceCommissionRate, setServiceCommissionRate] = useState<number>(40);
  const [productCommissionRate, setProductCommissionRate] = useState<number>(15);

  const metrics = useMemo(() => {
    const map: Record<string, { count: number; revenue: number }> = {};
    professionals.forEach((p) => {
      map[p.id] = { count: 0, revenue: 0 };
    });

    appointments.forEach((app) => {
      if (app.status === 'CONCLUIDO' && app.professionalId && map[app.professionalId]) {
        map[app.professionalId].count += 1;
        map[app.professionalId].revenue += app.finalAmount || app.servicePrice;
      }
    });

    const totalTeamAppointments = Object.values(map).reduce((acc, m) => acc + m.count, 0);
    const totalTeamRevenue = Object.values(map).reduce((acc, m) => acc + m.revenue, 0);

    return { perProf: map, totalTeamAppointments, totalTeamRevenue };
  }, [professionals, appointments]);

  const handleOpenAdd = () => {
    setEditingProf(null);
    setName('');
    setRole('');
    setPhone('');
    setEmail('');
    setPassword('123');
    setBio('');
    setAvatarUrl('');
    setColor(COLOR_PRESETS[professionals.length % COLOR_PRESETS.length].hex);
    setAllServices(true);
    setSelectedServiceIds(services.map((s) => s.id));
    setIsActive(true);
    setServiceCommissionRate(40);
    setProductCommissionRate(15);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prof: Professional) => {
    setEditingProf(prof);
    setName(prof.name);
    setRole(prof.role);
    setPhone(prof.phone || '');
    setEmail(prof.email || '');
    const existingAcc = StorageService.getAccounts().find(
      (a) => a.professionalId === prof.id || (prof.email && a.email.toLowerCase() === prof.email.toLowerCase())
    );
    setPassword(existingAcc?.password || '123');
    setBio(prof.bio || '');
    setAvatarUrl(prof.avatarUrl || '');
    setColor(prof.color || COLOR_PRESETS[0].hex);
    const hasAll = prof.services.includes('*') || prof.services.length === 0;
    setAllServices(hasAll);
    setSelectedServiceIds(hasAll ? services.map((s) => s.id) : prof.services);
    setIsActive(prof.isActive);
    setServiceCommissionRate(prof.serviceCommissionRate ?? 40);
    setProductCommissionRate(prof.productCommissionRate ?? 15);
    setIsModalOpen(true);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setAvatarUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleToggleService = (serviceId: string) => {
    if (selectedServiceIds.includes(serviceId)) {
      setSelectedServiceIds(selectedServiceIds.filter((id) => id !== serviceId));
    } else {
      setSelectedServiceIds([...selectedServiceIds, serviceId]);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;

    const assignedServices = allServices ? ['*'] : selectedServiceIds;

    if (editingProf) {
      const updatedProf: Professional = {
        ...editingProf,
        name: name.trim(),
        role: role.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        bio: bio.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        color,
        services: assignedServices,
        isActive,
        serviceCommissionRate: Number(serviceCommissionRate) || 0,
        productCommissionRate: Number(productCommissionRate) || 0,
      };
      const updated = professionals.map((p) => (p.id === editingProf.id ? updatedProf : p));
      onSaveProfessionals(updated);
      ApiService.updateProfessionalCommissionRules(editingProf.id, {
        serviceCommissionRate: updatedProf.serviceCommissionRate || 0,
        productCommissionRate: updatedProf.productCommissionRate || 0,
      }).catch(() => {});
      if (email.trim()) {
        StorageService.registerOrUpdateProfessionalAccount(updatedProf, password.trim() || '123');
      }
    } else {
      const newProf: Professional = {
        id: `prof_${Date.now()}`,
        salonId: profile.id,
        name: name.trim(),
        role: role.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        bio: bio.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        color,
        services: assignedServices,
        isActive: true,
        serviceCommissionRate: Number(serviceCommissionRate) || 0,
        productCommissionRate: Number(productCommissionRate) || 0,
      };
      onSaveProfessionals([...professionals, newProf]);
      if (email.trim()) {
        StorageService.registerOrUpdateProfessionalAccount(newProf, password.trim() || '123');
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (isProfessional) return;
    if (professionals.length <= 1) {
      alert('O salão precisa ter pelo menos um profissional cadastrado para receber agendamentos.');
      return;
    }
    if (window.confirm('Tem certeza que deseja remover este membro da equipe?')) {
      onSaveProfessionals(professionals.filter((p) => p.id !== id));
    }
  };

  const handleToggleActive = (id: string) => {
    if (isProfessional) return;
    onSaveProfessionals(
      professionals.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
    );
  };

  return (
    <div className="space-y-6">
      {isProfessional && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs text-slate-600 shadow-2xs">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-600 shrink-0">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold text-slate-900">Visualização da Equipe ({profile.businessName}):</span>{' '}
            <span>
              Você tem acesso para consultar especialidades e contatos de apoio dos colegas. O cadastro de novos profissionais ou desligamentos é exclusivo do proprietário.
            </span>
          </div>
        </div>
      )}

      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: `${primaryColor}15`,
              borderColor: `${primaryColor}35`,
              color: primaryColor,
            }}
          >
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Equipe & Profissionais — {profile.businessName}
            </h2>
            <p className="text-xs text-slate-500">
              Cadastre as pessoas que atendem no salão para que os clientes possam escolhê-las no agendamento online.
            </p>
          </div>
        </div>

        {!isProfessional && (
          <button
            onClick={handleOpenAdd}
            style={{ backgroundColor: primaryColor }}
            className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white hover:opacity-90 transition-all shadow-xs shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Novo Profissional
          </button>
        )}
      </div>

      {/* Quick Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Profissionais na Equipe
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-extrabold text-slate-900">{professionals.length}</span>
            <span className="text-xs text-emerald-700 font-semibold">
              ({professionals.filter((p) => p.isActive).length} ativos para agendamento)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Atendimentos Realizados pela Equipe
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-extrabold text-slate-900">{metrics.totalTeamAppointments}</span>
            <span className="text-xs text-slate-500">concluídos com sucesso</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Faturamento Total Atribuído
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-extrabold text-emerald-700">
              {formatBRL(metrics.totalTeamRevenue)}
            </span>
            <span className="text-xs text-slate-500">em caixa</span>
          </div>
        </div>
      </div>

      {/* Professionals List Grid */}
      {professionals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1F5F9] text-slate-500">
            <Users className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              Nenhum profissional cadastrado ainda
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cadastre os membros da sua equipe para organizar agendas individuais, especialidades e cálculo automático de comissões.
            </p>
          </div>
          {!isProfessional && (
            <button
              type="button"
              onClick={handleOpenAdd}
              style={{ backgroundColor: primaryColor }}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Cadastrar Primeiro Profissional</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {professionals.map((prof) => {
          const profMetrics = metrics.perProf[prof.id] || { count: 0, revenue: 0 };
          const initials = prof.name
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();

          const performsAll = prof.services.includes('*') || prof.services.length === 0;

          return (
            <div
              key={prof.id}
              className={`relative overflow-hidden rounded-2xl border p-5 transition-all shadow-2xs ${
                prof.isActive
                  ? 'border-[#E2E8F0] bg-white hover:border-slate-300'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  {prof.avatarUrl ? (
                    <img
                      src={prof.avatarUrl}
                      alt={prof.name}
                      className="h-13 w-13 shrink-0 rounded-2xl object-cover shadow-xs border-2"
                      style={{ borderColor: prof.color || '#10b981' }}
                    />
                  ) : (
                    <div
                      className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl font-bold shadow-xs text-sm border-2"
                      style={{
                        backgroundColor: `${prof.color}18`,
                        borderColor: prof.color,
                        color: prof.color,
                      }}
                    >
                      {initials}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">{prof.name}</h3>
                      {!prof.isActive && (
                        <span className="rounded-md bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          Pausado
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">{prof.role}</p>
                    {prof.phone && (
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 tabular-nums">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {prof.phone}
                      </p>
                    )}
                    {prof.email && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
                        <span className="flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 font-semibold text-blue-700">
                          <Key className="h-2.5 w-2.5" /> Login: {prof.email}
                        </span>
                        <span className="flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-semibold text-emerald-700">
                          Comissão: {prof.serviceCommissionRate ?? 40}% serv. / {prof.productCommissionRate ?? 15}% prod.
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {!isProfessional ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleOpenEdit(prof)}
                      title="Editar profissional"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(prof.id)}
                      title="Remover profissional"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="shrink-0">
                    {currentUser?.professionalId === prof.id ||
                    (currentUser?.email && prof.email && currentUser.email.toLowerCase() === prof.email.toLowerCase()) ? (
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                        Seu Perfil
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                        Colega
                      </span>
                    )}
                  </div>
                )}
              </div>

              {prof.bio && (
                <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed italic">
                  "{prof.bio}"
                </p>
              )}

              <div className="mt-4 pt-3 border-t border-[#E2E8F0]">
                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Serviços que realiza:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {performsAll ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <Sparkles className="h-3 w-3" /> Todos os serviços do salão
                    </span>
                  ) : (
                    services
                      .filter((s) => prof.services.includes(s.id))
                      .map((s) => (
                        <span
                          key={s.id}
                          className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-[#E2E8F0]"
                        >
                          {s.name}
                        </span>
                      ))
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs tabular-nums">
                <div className="flex items-center gap-4 text-slate-500">
                  <span>
                    <strong className="text-slate-900">{profMetrics.count}</strong> atendimentos
                  </span>
                  <span>
                    <strong className="text-emerald-700">{formatBRL(profMetrics.revenue)}</strong> em serviços
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleActive(prof.id)}
                  className={`text-[11px] font-bold transition-colors cursor-pointer ${
                    prof.isActive
                      ? 'text-slate-500 hover:text-amber-700'
                      : 'text-emerald-700 hover:underline'
                  }`}
                >
                  {prof.isActive ? 'Pausar Atendimentos' : 'Reativar Atendimentos'}
                </button>
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* Add / Edit Professional Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl border font-bold"
                  style={{ backgroundColor: `${color}15`, borderColor: color, color }}
                >
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingProf ? 'Editar Profissional' : 'Novo Membro da Equipe'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Configure os dados e serviços atendidos por este profissional
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-slate-700">
                <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-800">Assinatura Multi-Equipe:</span>{' '}
                  {editingProf
                    ? 'Edição dos dados e foto do integrante de equipe.'
                    : professionals.length === 0
                    ? 'O primeiro profissional é 100% incluso na sua assinatura base.'
                    : `Você já possui ${professionals.length} profissional(is). A adição deste novo membro adicionará R$ 19,90/mês ao seu faturamento SaaS.`}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Foto de Perfil do Profissional
                </label>
                <div className="flex items-center gap-3">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Preview"
                      className="h-12 w-12 rounded-xl object-cover border-2 shadow-2xs"
                      style={{ borderColor: color }}
                    />
                  ) : (
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-xl border-2 font-bold text-sm"
                      style={{ backgroundColor: `${color}15`, borderColor: color, color }}
                    >
                      {name ? name.slice(0, 2).toUpperCase() : 'FT'}
                    </div>
                  )}
                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors">
                      <span>Carregar Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFile}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="Ou cole a URL direta da foto"
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Profissional Demo"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cargo / Especialidade *
                  </label>
                  <input
                    type="text"
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Ex: Designer de Sobrancelhas"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp (opcional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-0000"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cor na Agenda & Crachá
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setColor(preset.hex)}
                        className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                          color === preset.hex ? 'scale-115 border-slate-900 shadow-sm' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                        title={preset.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bio / Apresentação curta (visível no agendamento)
                </label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Ex: Especialista em cortes visagistas com 5 anos de experiência."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Regras de Comissão & Repasse Automático (v2.0)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      % Comissão sobre Serviços (0 a 100%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={serviceCommissionRate}
                      onChange={(e) =>
                        setServiceCommissionRate(
                          Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      % Comissão sobre Produtos Home Care (0 a 100%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={productCommissionRate}
                      onChange={(e) =>
                        setProductCommissionRate(
                          Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-800">
                  <Lock className="h-4 w-4" />
                  <span>Acesso ao Sistema do Profissional (Login da Equipe)</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Cadastre o e-mail e a senha deste profissional para que ele possa acessar diretamente a plataforma.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      E-mail de Login do Profissional
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="profissional@exemplo.com"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Senha de Acesso (padrão: 123)
                    </label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="123"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Serviços que este profissional atende</span>
                  <label className="flex items-center gap-2 text-xs text-slate-700 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allServices}
                      onChange={(e) => {
                        setAllServices(e.target.checked);
                        if (e.target.checked) {
                          setSelectedServiceIds(services.map((s) => s.id));
                        }
                      }}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Atende todos os serviços</span>
                  </label>
                </div>

                {!allServices && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]">
                    {services.map((svc) => {
                      const isChecked = selectedServiceIds.includes(svc.id);
                      return (
                        <label
                          key={svc.id}
                          className={`flex items-center gap-2 rounded-lg border p-2 cursor-pointer text-xs transition-colors ${
                            isChecked
                              ? 'border-emerald-300 bg-emerald-50 text-slate-900 font-semibold'
                              : 'border-[#E2E8F0] bg-white text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleService(svc.id)}
                            className="rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="truncate">{svc.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: primaryColor }}
                  className="flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white hover:opacity-90 transition-all shadow-sm"
                >
                  <Check className="h-4 w-4" />
                  Salvar Profissional
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
