import React, { useState, useEffect } from 'react';
import {
  X,
  Palette,
  Upload,
  Image as ImageIcon,
  Check,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { UserProfile } from '../../types';

interface BrandSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: UserProfile;
  onSaveBrand: (updatedSalon: UserProfile) => void;
}

const PRESET_PALETTES = [
  {
    name: 'Esmeralda & Floresta (Saúde & Estética)',
    primary: '#10b981',
    secondary: '#047857',
  },
  {
    name: 'Âmbar & Couro (Barbearias & Clássico)',
    primary: '#f59e0b',
    secondary: '#b45309',
  },
  {
    name: 'Rosa Fúcsia & Framboesa (Beleza & Nail)',
    primary: '#ec4899',
    secondary: '#be185d',
  },
  {
    name: 'Índigo Moderno & Real (Salões de Luxo)',
    primary: '#6366f1',
    secondary: '#4338ca',
  },
  {
    name: 'Azul Elétrico & Marinho (Geral & Barbershop)',
    primary: '#3b82f6',
    secondary: '#1d4ed8',
  },
  {
    name: 'Violeta Lavanda & Ameixa (Spa & Relaxamento)',
    primary: '#8b5cf6',
    secondary: '#6d28d9',
  },
  {
    name: 'Rubi & Carmim (Atelier & Maquiagem)',
    primary: '#f43f5e',
    secondary: '#e11d48',
  },
  {
    name: 'Cobre & Bronze (Vintage Premium)',
    primary: '#ea580c',
    secondary: '#c2410c',
  },
];

const PRESET_LOGOS = [
  {
    label: 'Clínica & Estética',
    url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&h=300&fit=crop&crop=faces',
  },
  {
    label: 'Barbearia Vintage',
    url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=300&h=300&fit=crop&crop=faces',
  },
  {
    label: 'Salão & Cabelos',
    url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=300&h=300&fit=crop&crop=faces',
  },
  {
    label: 'Spa & Bem-Estar',
    url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=300&h=300&fit=crop&crop=faces',
  },
];

export const BrandSettingsModal: React.FC<BrandSettingsModalProps> = ({
  isOpen,
  onClose,
  salon,
  onSaveBrand,
}) => {
  const [primaryColor, setPrimaryColor] = useState(salon.primaryColor || '#10b981');
  const [secondaryColor, setSecondaryColor] = useState(salon.secondaryColor || '#047857');
  const [avatarUrl, setAvatarUrl] = useState(salon.avatarUrl || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setPrimaryColor(salon.primaryColor || '#10b981');
    setSecondaryColor(salon.secondaryColor || '#047857');
    setAvatarUrl(salon.avatarUrl || '');
  }, [salon.id, salon.primaryColor, salon.secondaryColor, salon.avatarUrl, isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      ...salon,
      primaryColor,
      secondaryColor,
      avatarUrl,
    };
    onSaveBrand(updated);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 800);
  };

  return (
    <div
      id="brand-settings-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        id="brand-settings-modal-card"
        className="w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="relative bg-[#F8FAFC] p-6 border-b border-[#E2E8F0]">
          <button
            id="close-brand-settings-modal-btn"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: `${primaryColor}15`,
                borderColor: `${primaryColor}40`,
                color: primaryColor,
              }}
            >
              <Palette className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Identidade Visual & Cores do Salão</h2>
              <p className="text-xs text-slate-500">
                Personalize as cores primárias, secundárias e a foto de perfil/logo para o seu estabelecimento
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6">
          {savedSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              Identidade visual salva e aplicada com sucesso!
            </div>
          )}

          {/* 1. Foto de Perfil / Logo do Salão */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <ImageIcon className="h-4 w-4" style={{ color: primaryColor }} />
                Foto de Perfil / Logotipo do Salão
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Remover foto
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="relative group shrink-0">
                <img
                  src={
                    avatarUrl ||
                    'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&h=300&fit=crop&crop=faces'
                  }
                  alt={salon.businessName}
                  className="h-20 w-20 rounded-2xl object-cover border-2 shadow-sm transition-transform group-hover:scale-105"
                  style={{ borderColor: primaryColor }}
                />
                <label className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-white border border-[#E2E8F0] text-slate-700 cursor-pointer hover:bg-[#F1F5F9] transition-colors shadow-xs">
                  <Upload className="h-3.5 w-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="flex gap-2">
                  <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] px-3 py-2 text-xs font-bold text-slate-700 transition-colors">
                    <Upload className="h-4 w-4" style={{ color: primaryColor }} />
                    <span>Carregar Imagem do Computador</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <input
                    id="salon-avatar-url-input"
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="Ou cole a URL direta da imagem (ex: https://...)"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-slate-500">Exemplos rápidos:</span>
                  {PRESET_LOGOS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatarUrl(p.url)}
                      className="text-[10px] rounded-md bg-white border border-[#E2E8F0] px-2 py-0.5 font-semibold text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Cores Primárias e Secundárias */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-5">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <Palette className="h-4 w-4" style={{ color: primaryColor }} />
              Cores Primária & Secundária
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white space-y-2">
                <span className="text-xs font-bold text-slate-900 block">
                  Cor Primária (Destaques & Ações Principais)
                </span>
                <div className="flex items-center gap-3">
                  <input
                    id="primary-color-picker"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-12 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                  />
                  <input
                    id="primary-color-text"
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-28 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 uppercase text-center focus:border-emerald-500 focus:outline-none"
                  />
                  <div
                    className="h-7 w-7 rounded-lg border border-slate-200 shadow-2xs"
                    style={{ backgroundColor: primaryColor }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Usada em botões de agendamento, cabeçalho e destaques.
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white space-y-2">
                <span className="text-xs font-bold text-slate-900 block">
                  Cor Secundária (Bordas, Contrastes & Badges)
                </span>
                <div className="flex items-center gap-3">
                  <input
                    id="secondary-color-picker"
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="h-10 w-12 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                  />
                  <input
                    id="secondary-color-text"
                    type="text"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="w-28 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 uppercase text-center focus:border-emerald-500 focus:outline-none"
                  />
                  <div
                    className="h-7 w-7 rounded-lg border border-slate-200 shadow-2xs"
                    style={{ backgroundColor: secondaryColor }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Usada em sub-banners, bordas ativas e ícones auxiliares.
                </span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-600 block mb-2">
                Ou selecione uma combinação pronta refinada:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PRESET_PALETTES.map((pal, idx) => {
                  const isSelected =
                    primaryColor.toLowerCase() === pal.primary.toLowerCase() &&
                    secondaryColor.toLowerCase() === pal.secondary.toLowerCase();

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPrimaryColor(pal.primary);
                        setSecondaryColor(pal.secondary);
                      }}
                      className={`p-2 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'border-slate-900 bg-white shadow-xs ring-1 ring-slate-900/20'
                          : 'border-[#E2E8F0] bg-white hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <div
                          className="h-5 w-5 rounded-md shadow-2xs"
                          style={{ backgroundColor: pal.primary }}
                        />
                        <div
                          className="h-5 w-5 rounded-md shadow-2xs"
                          style={{ backgroundColor: pal.secondary }}
                        />
                      </div>
                      {isSelected && <Check className="h-3.5 w-3.5 text-slate-900" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Live Preview Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-3">
            <span className="text-xs font-extrabold text-slate-600 uppercase tracking-wider block">
              Pré-visualização em Tempo Real (Tema Neutro Slate)
            </span>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <img
                  src={
                    avatarUrl ||
                    'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&h=300&fit=crop&crop=faces'
                  }
                  alt="Preview"
                  className="h-10 w-10 rounded-xl object-cover border-2"
                  style={{ borderColor: primaryColor }}
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{salon.businessName}</h4>
                  <span
                    className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: `${primaryColor}15`,
                      color: primaryColor,
                    }}
                  >
                    {salon.businessType}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                <span className="text-xs text-slate-500">Exemplo de botão de reserva:</span>
                <button
                  type="button"
                  className="rounded-lg px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all"
                  style={{ backgroundColor: primaryColor }}
                >
                  Solicitar Agendamento
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#F1F5F9] transition-colors"
            >
              Cancelar
            </button>
            <button
              id="save-brand-btn"
              type="submit"
              className="rounded-xl px-5 py-2.5 text-xs font-bold text-white flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <Save className="h-4 w-4" />
              Salvar Identidade Visual
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
