import React, { useState } from 'react';
import { ServiceItem, UserProfile, UserAccount } from '../../types';
import { formatBRL } from '../../lib/whatsapp';
import { Plus, Clock, Edit2, Trash2, X, Lock } from 'lucide-react';

interface ServicesCatalogProps {
  services: ServiceItem[];
  profile?: UserProfile;
  currentUser?: UserAccount | null;
  onSaveService: (service: ServiceItem) => void;
  onDeleteService: (id: string) => void;
  primaryColor?: string;
}

export const ServicesCatalog: React.FC<ServicesCatalogProps> = ({
  services,
  profile,
  currentUser,
  onSaveService,
  onDeleteService,
  primaryColor = '#10b981',
}) => {
  const isProfessional = currentUser?.role === 'PROFISSIONAL';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [price, setPrice] = useState(150);
  const [category, setCategory] = useState('Facial');
  const [isActive, setIsActive] = useState(true);

  const handleOpenCreate = () => {
    setEditingService(null);
    setName('');
    setDescription('');
    setDurationMinutes(60);
    setPrice(120);
    setCategory('Facial');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (srv: ServiceItem) => {
    setEditingService(srv);
    setName(srv.name);
    setDescription(srv.description);
    setDurationMinutes(srv.durationMinutes);
    setPrice(srv.price);
    setCategory(srv.category);
    setIsActive(srv.isActive);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isProfessional) return;

    const item: ServiceItem = {
      id: editingService ? editingService.id : `srv_${Date.now()}`,
      salonId: profile?.id,
      name: name.trim(),
      description: description.trim(),
      durationMinutes: Number(durationMinutes) || 30,
      price: Number(price) || 0,
      category: category.trim() || 'Geral',
      isActive,
    };

    onSaveService(item);
    setIsModalOpen(false);
  };

  const handleToggleActive = (srv: ServiceItem) => {
    if (isProfessional) return;
    onSaveService({ ...srv, isActive: !srv.isActive });
  };

  return (
    <div className="space-y-6">
      {isProfessional && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs text-slate-600 shadow-2xs">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-600 shrink-0">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold text-slate-900">Tabela de Serviços ({profile?.businessName || 'Salão'}):</span>{' '}
            <span>
              Modo Consulta — Valores de tabela e tempo estimado fixados pela gerência do salão para o agendamento dos seus clientes.
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Catálogo de Serviços & Tabela de Preços
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Defina a duração e valores dos seus procedimentos para cálculo automático da grade e faturamento.
          </p>
        </div>

        {!isProfessional && (
          <button
            id="btn-new-service"
            onClick={handleOpenCreate}
            style={{ backgroundColor: primaryColor }}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-all shrink-0 hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Serviço</span>
          </button>
        )}
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((srv) => (
          <div
            key={srv.id}
            className={`rounded-2xl border p-4.5 transition-all ${
              srv.isActive
                ? 'border-[#E2E8F0] bg-white shadow-2xs hover:border-slate-300'
                : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-full bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                {srv.category}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleToggleActive(srv)}
                  disabled={isProfessional}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                    srv.isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#F1F5F9] text-slate-500 border border-[#E2E8F0]'
                  } ${isProfessional ? 'cursor-default' : 'cursor-pointer'}`}
                  title={isProfessional ? 'Status fixado pelo salão' : srv.isActive ? 'Clique para desativar' : 'Clique para ativar'}
                >
                  {srv.isActive ? 'Ativo' : 'Inativo'}
                </button>
                {!isProfessional && (
                  <>
                    <button
                      onClick={() => handleOpenEdit(srv)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900 hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                      title="Editar serviço"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteService(srv.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Excluir serviço"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <h3 className="mt-2.5 text-sm font-bold text-slate-900">{srv.name}</h3>
            <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
              {srv.description}
            </p>

            <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs tabular-nums">
              <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                <Clock className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                <span>{srv.durationMinutes} minutos</span>
              </div>
              <span className="text-base font-extrabold text-slate-900">
                {formatBRL(srv.price)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* MODAL: Service Create / Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingService ? 'Editar Serviço' : 'Novo Serviço'}
                </h3>
                <p className="text-xs text-slate-500">
                  Defina os parâmetros que regem a duração de atendimento na agenda.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nome do Procedimento *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Limpeza de Pele Profunda, Corte Degradê"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Descrição detalhada para o cliente
                </label>
                <textarea
                  rows={2}
                  placeholder="Explique o que está incluso no atendimento..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Duração (minutos) *
                  </label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  >
                    <option value={15}>15 minutos</option>
                    <option value={30}>30 minutos</option>
                    <option value={45}>45 minutos</option>
                    <option value={60}>60 minutos (1 hora)</option>
                    <option value={75}>75 minutos</option>
                    <option value={90}>90 minutos (1h 30m)</option>
                    <option value={120}>120 minutos (2 horas)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Preço (R$) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    required
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categoria</label>
                  <input
                    type="text"
                    placeholder="Ex: Facial, Corporal, Cabelo, Barba"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="chk-service-active"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-0"
                  />
                  <label htmlFor="chk-service-active" className="font-semibold text-slate-700 cursor-pointer">
                    Visível no link público
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-save-service"
                  style={{ backgroundColor: primaryColor }}
                  className="flex-1 rounded-xl py-2.5 font-bold text-white shadow-sm hover:opacity-95 transition-all"
                >
                  Salvar Serviço
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
