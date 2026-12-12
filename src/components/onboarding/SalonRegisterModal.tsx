import React, { useState, useEffect } from 'react';
import { UserProfile, UserAccount } from '../../types';
import {
  Store,
  Plus,
  Building2,
  MapPin,
  CheckCircle2,
  X,
  Sparkles,
  Check,
  Briefcase,
  Shield,
  Lock,
} from 'lucide-react';

interface SalonRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  salons: UserProfile[];
  currentSalon: UserProfile;
  user?: UserAccount | null;
  onSwitchSalon: (salonId: string) => void;
  onCreateSalon: (data: {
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
  }) => void;
  onUpdateSalon: (updatedProfile: UserProfile) => void;
}

const BUSINESS_TYPES = [
  'Salão de Beleza & Cabelo',
  'Barbearia & Barbearia Premium',
  'Clínica de Estética & Biomédica',
  'Esmalteria & Nail Designer',
  'Estúdio de Sobrancelhas & Cílios',
  'Spa & Massoterapia',
  'Estúdio de Tatuagem & Piercing',
  'Outro Espaço de Atendimento',
];

export const SalonRegisterModal: React.FC<SalonRegisterModalProps> = ({
  isOpen,
  onClose,
  salons,
  currentSalon,
  user,
  onSwitchSalon,
  onCreateSalon,
  onUpdateSalon,
}) => {
  const [activeTab, setActiveTab] = useState<'REGISTER' | 'LIST' | 'EDIT'>('REGISTER');

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#10b981');
  const [secondaryColor, setSecondaryColor] = useState('#047857');
  const [successMessage, setSuccessMessage] = useState('');

  const [editName, setEditName] = useState(currentSalon.name);
  const [editBusinessName, setEditBusinessName] = useState(currentSalon.businessName);
  const [editBusinessType, setEditBusinessType] = useState(currentSalon.businessType || BUSINESS_TYPES[0]);
  const [editPhone, setEditPhone] = useState(currentSalon.phone);
  const [editAddress, setEditAddress] = useState(currentSalon.address);
  const [editCity, setEditCity] = useState(currentSalon.city);
  const [editPixKey, setEditPixKey] = useState(currentSalon.pixKey || '');
  const [editBio, setEditBio] = useState(currentSalon.bio || '');
  const [editAvatarUrl, setEditAvatarUrl] = useState(currentSalon.avatarUrl || '');
  const [editPrimaryColor, setEditPrimaryColor] = useState(currentSalon.primaryColor || '#10b981');
  const [editSecondaryColor, setEditSecondaryColor] = useState(currentSalon.secondaryColor || '#047857');

  useEffect(() => {
    setEditName(currentSalon.name);
    setEditBusinessName(currentSalon.businessName);
    setEditBusinessType(currentSalon.businessType || BUSINESS_TYPES[0]);
    setEditPhone(currentSalon.phone);
    setEditAddress(currentSalon.address);
    setEditCity(currentSalon.city);
    setEditPixKey(currentSalon.pixKey || '');
    setEditBio(currentSalon.bio || '');
    setEditAvatarUrl(currentSalon.avatarUrl || '');
    setEditPrimaryColor(currentSalon.primaryColor || '#10b981');
    setEditSecondaryColor(currentSalon.secondaryColor || '#047857');
  }, [
    currentSalon.id,
    currentSalon.name,
    currentSalon.businessName,
    currentSalon.businessType,
    currentSalon.phone,
    currentSalon.address,
    currentSalon.city,
    currentSalon.pixKey,
    currentSalon.bio,
    currentSalon.avatarUrl,
    currentSalon.primaryColor,
    currentSalon.secondaryColor,
  ]);

  if (!isOpen) return null;

  const handlePhoneMask = (val: string, setter: (v: string) => void) => {
    let clean = val.replace(/\D/g, '');
    if (clean.length > 11) clean = clean.slice(0, 11);
    if (clean.length <= 10) {
      clean = clean.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else {
      clean = clean.replace(/^(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
    }
    setter(clean);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>, setter: (v: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setter(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !name.trim() || !phone.trim() || !address.trim() || !city.trim()) {
      return;
    }

    onCreateSalon({
      name: name.trim(),
      businessName: businessName.trim(),
      businessType,
      phone: phone.trim(),
      email: email.trim() || undefined,
      address: address.trim(),
      city: city.trim(),
      pixKey: pixKey.trim() || phone.trim(),
      bio: bio.trim() || undefined,
      avatarUrl: avatarUrl.trim() || undefined,
      primaryColor,
      secondaryColor,
    });

    setSuccessMessage(`Salão "${businessName}" cadastrado com sucesso!`);
    setTimeout(() => {
      setSuccessMessage('');
      onClose();
    }, 1200);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSalon({
      ...currentSalon,
      name: editName.trim(),
      businessName: editBusinessName.trim(),
      businessType: editBusinessType,
      phone: editPhone.trim(),
      address: editAddress.trim(),
      city: editCity.trim(),
      pixKey: editPixKey.trim(),
      bio: editBio.trim(),
      avatarUrl: editAvatarUrl.trim() || undefined,
      primaryColor: editPrimaryColor,
      secondaryColor: editSecondaryColor,
    });
    setSuccessMessage('Dados atualizados com sucesso!');
    setTimeout(() => {
      setSuccessMessage('');
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Gestão de Estabelecimentos</h2>
              <p className="text-xs text-slate-500">
                Cadastre o seu salão, barbearia ou clínica e alterne entre espaços
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#E2E8F0] bg-white px-6 pt-2">
          <button
            onClick={() => setActiveTab('REGISTER')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'REGISTER'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Plus className="h-4 w-4" />
            Inscreva seu Salão (Novo)
          </button>
          <button
            onClick={() => setActiveTab('LIST')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'LIST'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Salões Cadastrados ({salons.length})
          </button>
          <button
            onClick={() => setActiveTab('EDIT')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'EDIT'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            Editar Salão Atual
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {successMessage ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 mb-4 animate-bounce">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="text-base font-bold text-slate-900">{successMessage}</p>
            </div>
          ) : activeTab === 'REGISTER' ? (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 flex items-start gap-2.5 text-xs text-slate-700">
                <Sparkles className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-blue-800">Assinatura Multi-Salão:</span>{' '}
                  {salons.length === 0
                    ? 'Seu primeiro salão está 100% incluso na sua assinatura base.'
                    : `Você já possui ${salons.length} salão(ões). O cadastro desta nova unidade adicionará automaticamente R$ 39,90/mês ao seu faturamento SaaS.`}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Foto de Perfil / Logotipo do Salão
                </label>
                <div className="flex items-center gap-3">
                  <img
                    src={
                      avatarUrl ||
                      'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&h=300&fit=crop&crop=faces'
                    }
                    alt="Preview"
                    className="h-12 w-12 rounded-xl object-cover border-2"
                    style={{ borderColor: primaryColor }}
                  />
                  <div className="flex-1 space-y-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors">
                      <span>Escolher Imagem</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageFile(e, setAvatarUrl)}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="Ou cole a URL da imagem aqui"
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Cor Primária da Marca
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-24 rounded border border-[#E2E8F0] bg-white px-2 py-1 text-xs font-mono font-bold uppercase text-slate-900"
                    />
                    <div
                      className="h-6 w-6 rounded border border-slate-200"
                      style={{ backgroundColor: primaryColor }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Cor Secundária (Destaques)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-24 rounded border border-[#E2E8F0] bg-white px-2 py-1 text-xs font-mono font-bold uppercase text-slate-900"
                    />
                    <div
                      className="h-6 w-6 rounded border border-slate-200"
                      style={{ backgroundColor: secondaryColor }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome do Estabelecimento / Salão *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Ex: Estúdio Exemplo"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seu Nome / Responsável Principal *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Responsável Demo"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Segmento de Atuação *
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {BUSINESS_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp para Agendamentos *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => handlePhoneMask(e.target.value, setPhone)}
                    placeholder="(11) 99999-0000"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Chave PIX (opcional para recebimento)
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    placeholder="CNPJ, Celular ou E-mail"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Endereço Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ex: Rua Exemplo, 100 - Centro"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cidade - Estado *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex: Curitiba - PR"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Apresentação / Bio do Salão
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Escreva uma breve mensagem de boas-vindas que os clientes verão na página de agendamento..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-sm cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Cadastrar Salão & Abrir Agenda
                </button>
              </div>
            </form>
          ) : activeTab === 'LIST' ? (
            <div className="space-y-3">
              {user?.role === 'SUPER_ADMIN' ? (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                  <Shield className="h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-bold">Visão Global da Rede (Super Admin):</span>
                    <span className="ml-1">
                      Você possui autorização para auditar e gerenciar todos os {salons.length} estabelecimentos cadastrados na plataforma.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                  <Lock className="h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <span className="font-bold">Privacidade & Isolamento Rigoroso de Dados:</span>
                    <span className="ml-1">
                      Você tem acesso exclusivo apenas às unidades vinculadas à sua conta.
                    </span>
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-500 mb-2">
                Clique em qualquer estabelecimento abaixo para gerenciar a equipe, horários e agendamentos:
              </p>

              {salons.map((salon) => {
                const isCurrent = salon.id === currentSalon.id;
                return (
                  <div
                    key={salon.id}
                    onClick={() => {
                      onSwitchSalon(salon.id);
                      setSuccessMessage(`Alternado para: ${salon.businessName}`);
                      setTimeout(() => {
                        setSuccessMessage('');
                        onClose();
                      }, 800);
                    }}
                    className={`group relative flex items-start justify-between rounded-xl border p-4 cursor-pointer transition-all ${
                      isCurrent
                        ? 'border-emerald-400 bg-emerald-50/70 shadow-2xs'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300 hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                          isCurrent
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-700 font-bold'
                            : 'border-[#E2E8F0] bg-white text-slate-600'
                        }`}
                      >
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {salon.businessName}
                          </h3>
                          {isCurrent && (
                            <span className="flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              <Check className="h-3 w-3" /> Ativo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                          {salon.name} • {salon.businessType || 'Salão'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {salon.address}, {salon.city}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                        isCurrent
                          ? 'bg-emerald-600 text-white'
                          : 'border border-[#E2E8F0] bg-white text-slate-700 group-hover:border-emerald-500 group-hover:text-emerald-700'
                      }`}
                    >
                      {isCurrent ? 'Selecionado' : 'Alternar'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome do Estabelecimento *
                  </label>
                  <input
                    type="text"
                    required
                    value={editBusinessName}
                    onChange={(e) => setEditBusinessName(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Responsável / Proprietário *
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Segmento de Atuação
                </label>
                <select
                  value={editBusinessType}
                  onChange={(e) => setEditBusinessType(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {BUSINESS_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp para Contato
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => handlePhoneMask(e.target.value, setEditPhone)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Chave PIX
                  </label>
                  <input
                    type="text"
                    value={editPixKey}
                    onChange={(e) => setEditPixKey(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Endereço
                  </label>
                  <input
                    type="text"
                    required
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cidade / UF
                  </label>
                  <input
                    type="text"
                    required
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bio / Apresentação
                </label>
                <textarea
                  rows={2}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
