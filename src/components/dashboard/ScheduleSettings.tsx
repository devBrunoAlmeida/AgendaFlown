import React, { useState } from 'react';
import {
  BusinessHour,
  ScheduleBlock,
  UserProfile,
  UserAccount,
} from '../../types';
import { formatDateBR } from '../../lib/whatsapp';
import {
  Clock,
  Lock,
  Trash2,
  Check,
  Coffee,
  X,
} from 'lucide-react';

interface ScheduleSettingsProps {
  businessHours: BusinessHour[];
  scheduleBlocks: ScheduleBlock[];
  profile?: UserProfile;
  currentUser?: UserAccount | null;
  onSaveBusinessHours: (hours: BusinessHour[]) => void;
  onAddScheduleBlock: (block: Omit<ScheduleBlock, 'id'>) => void;
  onDeleteScheduleBlock: (id: string) => void;
  primaryColor?: string;
}

const DAYS_OF_WEEK = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const ScheduleSettings: React.FC<ScheduleSettingsProps> = ({
  businessHours,
  scheduleBlocks,
  profile,
  currentUser,
  onSaveBusinessHours,
  onAddScheduleBlock,
  onDeleteScheduleBlock,
  primaryColor = '#10b981',
}) => {
  const isProfessional = currentUser?.role === 'PROFISSIONAL';

  const [hoursState, setHoursState] = useState<BusinessHour[]>(businessHours);
  const [isSavedMessage, setIsSavedMessage] = useState(false);

  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockDate, setBlockDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blockAllDay, setBlockAllDay] = useState(false);
  const [blockStart, setBlockStart] = useState('13:00');
  const [blockEnd, setBlockEnd] = useState('15:00');
  const [blockNotes, setBlockNotes] = useState('');

  const handleToggleDay = (dayIndex: number) => {
    setHoursState((prev) =>
      prev.map((h) => (h.dayOfWeek === dayIndex ? { ...h, isOpen: !h.isOpen } : h))
    );
  };

  const handleTimeChange = (
    dayIndex: number,
    field: 'startTime' | 'endTime' | 'breakStart' | 'breakEnd',
    val: string
  ) => {
    setHoursState((prev) =>
      prev.map((h) => (h.dayOfWeek === dayIndex ? { ...h, [field]: val } : h))
    );
  };

  const handleToggleBreak = (dayIndex: number) => {
    setHoursState((prev) =>
      prev.map((h) =>
        h.dayOfWeek === dayIndex
          ? {
              ...h,
              hasBreak: !h.hasBreak,
              breakStart: h.breakStart || '12:00',
              breakEnd: h.breakEnd || '13:00',
            }
          : h
      )
    );
  };

  const handleSaveHours = () => {
    if (isProfessional) return;
    onSaveBusinessHours(hoursState);
    setIsSavedMessage(true);
    setTimeout(() => setIsSavedMessage(false), 2500);
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim() || !blockDate) return;

    onAddScheduleBlock({
      salonId: profile?.id,
      title: blockTitle.trim(),
      date: blockDate,
      startTime: blockAllDay ? '00:00' : blockStart,
      endTime: blockAllDay ? '23:59' : blockEnd,
      isAllDay: blockAllDay,
      notes: blockNotes.trim() || undefined,
    });

    setIsBlockModalOpen(false);
    setBlockTitle('');
    setBlockNotes('');
  };

  return (
    <div className="space-y-6">
      {isProfessional && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs text-slate-600 shadow-2xs">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-600 shrink-0">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold text-slate-900">
              Jornada de Atendimento ({profile?.businessName || 'Salão'}):
            </span>{' '}
            <span>
              Grade semanal fixada pela gerência do salão. Use o botão{' '}
              <strong>Criar Bloqueio Pontual</strong> para registrar suas folgas ou
              indisponibilidades temporárias.
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Grade de Horários & Bloqueios de Agenda
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure seu expediente semanal e cadastre bloqueios pontuais (folgas, compromissos
            pessoais e médicos).
          </p>
        </div>

        <button
          id="btn-new-schedule-block"
          onClick={() => setIsBlockModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-500 shadow-xs transition-all shrink-0 cursor-pointer"
        >
          <Lock className="h-4 w-4" />
          <span>Criar Bloqueio Pontual</span>
        </button>
      </div>

      {/* Grid: 2 Columns on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">Jornada de Atendimento Semanal</h2>
            </div>
            {!isProfessional ? (
              <button
                id="btn-save-business-hours"
                onClick={handleSaveHours}
                style={{ backgroundColor: primaryColor }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-all shadow-xs cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{isSavedMessage ? 'Salvo com sucesso!' : 'Salvar Grade'}</span>
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-slate-400">Fixada pelo salão</span>
            )}
          </div>

          <div className="space-y-3">
            {hoursState.map((bh) => (
              <div
                key={bh.dayOfWeek}
                className={`rounded-xl border p-3 transition-colors ${
                  bh.isOpen
                    ? 'border-[#E2E8F0] bg-[#F8FAFC]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]/60 opacity-65'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-[150px]">
                    <button
                      type="button"
                      onClick={() => handleToggleDay(bh.dayOfWeek)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        bh.isOpen ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                          bh.isOpen ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">
                        {DAYS_OF_WEEK[bh.dayOfWeek]}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {bh.isOpen ? 'Com expediente' : 'Fechado / Folga'}
                      </span>
                    </div>
                  </div>

                  {bh.isOpen ? (
                    <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={bh.startTime}
                          onChange={(e) =>
                            handleTimeChange(bh.dayOfWeek, 'startTime', e.target.value)
                          }
                          className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
                        />
                        <span className="text-slate-400">às</span>
                        <input
                          type="time"
                          value={bh.endTime}
                          onChange={(e) =>
                            handleTimeChange(bh.dayOfWeek, 'endTime', e.target.value)
                          }
                          className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
                        <button
                          type="button"
                          onClick={() => handleToggleBreak(bh.dayOfWeek)}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            bh.hasBreak
                              ? 'bg-amber-50 text-amber-800 border border-amber-300'
                              : 'bg-white border border-[#E2E8F0] text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <Coffee className="h-3 w-3" />
                          <span>Almoço</span>
                        </button>

                        {bh.hasBreak && (
                          <div className="flex items-center gap-1 text-[11px]">
                            <input
                              type="time"
                              value={bh.breakStart || '12:00'}
                              onChange={(e) =>
                                handleTimeChange(bh.dayOfWeek, 'breakStart', e.target.value)
                              }
                              className="rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-semibold text-slate-900"
                            />
                            <span className="text-slate-400">-</span>
                            <input
                              type="time"
                              value={bh.breakEnd || '13:00'}
                              onChange={(e) =>
                                handleTimeChange(bh.dayOfWeek, 'breakEnd', e.target.value)
                              }
                              className="rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-semibold text-slate-900"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      Horários desabilitados para clientes
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Schedule Blocks */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">Bloqueios Ativos</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {scheduleBlocks.length} registros
            </span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Estes horários são automaticamente removidos da grade pública pelo motor de
            disponibilidade.
          </p>

          {scheduleBlocks.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
              Nenhum bloqueio cadastrado. Clique no botão acima para adicionar.
            </div>
          ) : (
            <div className="space-y-2.5">
              {scheduleBlocks.map((blk) => (
                <div
                  key={blk.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs tabular-nums"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900">{blk.title}</h4>
                      <div className="mt-1 flex items-center gap-2 text-slate-600">
                        <span className="font-mono font-bold text-amber-800">
                          {formatDateBR(blk.date)}
                        </span>
                        <span>•</span>
                        <span>
                          {blk.isAllDay ? 'Dia Inteiro' : `${blk.startTime} às ${blk.endTime}`}
                        </span>
                      </div>
                      {blk.notes && (
                        <p className="mt-1 text-[11px] text-slate-500 italic">{blk.notes}</p>
                      )}
                    </div>
                    <button
                      onClick={() => onDeleteScheduleBlock(blk.id)}
                      className="text-slate-400 hover:text-rose-600 transition-colors p-1 cursor-pointer"
                      title="Excluir bloqueio"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Add Schedule Block */}
      {isBlockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Criar Bloqueio de Horário</h3>
                <p className="text-xs text-slate-500">
                  Impede agendamentos no período selecionado.
                </p>
              </div>
              <button
                onClick={() => setIsBlockModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBlock} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Motivo / Título do Bloqueio *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Consulta Médica, Manutenção, Folga"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Data *</label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  id="chk-all-day"
                  checked={blockAllDay}
                  onChange={(e) => setBlockAllDay(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-0"
                />
                <label htmlFor="chk-all-day" className="font-semibold text-slate-700 cursor-pointer">
                  Bloquear o dia inteiro
                </label>
              </div>

              {!blockAllDay && (
                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Início *</label>
                    <input
                      type="time"
                      required
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Término *</label>
                    <input
                      type="time"
                      required
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Observações internas:
                </label>
                <input
                  type="text"
                  placeholder="Detalhes adicionais (opcional)"
                  value={blockNotes}
                  onChange={(e) => setBlockNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBlockModalOpen(false)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 font-semibold text-slate-700 hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-save-schedule-block"
                  className="flex-1 rounded-xl bg-amber-600 py-2.5 font-bold text-white hover:bg-amber-500"
                >
                  Salvar Bloqueio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
