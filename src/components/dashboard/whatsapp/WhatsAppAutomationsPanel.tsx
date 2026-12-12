import React, { useState, useEffect, useRef } from 'react';
import {
  UserProfile,
  WhatsAppAutomations,
  WhatsAppAutomationTriggerKey,
  WhatsAppReminderHours,
} from '../../../types';
import { ApiService } from '../../../lib/api';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Inbox,
  MessageCircle,
  RotateCcw,
  Save,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface WhatsAppAutomationsPanelProps {
  profile?: UserProfile;
  primaryColor?: string;
  secondaryColor?: string;
  onProfileUpdate?: (updated: Partial<UserProfile>) => void;
}

const DEFAULT_AUTOMATIONS: WhatsAppAutomations = {
  bookingReceived: {
    enabled: true,
    template:
      'Olá, *{{cliente}}*! 👋\n\nRecebemos sua solicitação de agendamento no *{{salao}}*:\n✨ Serviço: *{{servico}}*\n👤 Profissional: *{{profissional}}*\n📅 Data: *{{data}}* às *{{hora}}*\n💰 Valor: *{{valor}}*\n\nAssim que a equipe confirmar seu horário na agenda, você receberá um aviso por aqui!',
  },
  bookingConfirmed: {
    enabled: true,
    template:
      'Olá, *{{cliente}}*! ✨\n\nSeu agendamento para *{{servico}}* com *{{profissional}}* no *{{salao}}* foi *CONFIRMADO*!\n📅 Data: *{{data}}* às *{{hora}}*\n💰 Valor: *{{valor}}*\n\nCaso precise reagendar ou cancelar, responda *2* nesta conversa.',
  },
  bookingCanceled: {
    enabled: true,
    template:
      'Olá, *{{cliente}}*.\n\nInformamos que seu agendamento de *{{servico}}* para *{{data}}* às *{{hora}}* no *{{salao}}* foi cancelado.\n\nEntre em contato conosco caso deseje escolher um novo horário.',
  },
  appointmentReminder: {
    enabled: true,
    template:
      'Olá, *{{cliente}}*! ⏰\n\nLembrete do seu atendimento de *{{servico}}* com *{{profissional}}* em *{{data}}* às *{{hora}}* no *{{salao}}*.\n\nResponda:\n*1* — Para CONFIRMAR sua presença\n*2* — Caso precise CANCELAR',
  },
  postServiceThanks: {
    enabled: false,
    template:
      'Olá, *{{cliente}}*! 💖\n\nMuito obrigado pela sua visita hoje no *{{salao}}* para realizar *{{servico}}* com *{{profissional}}*!\n\nEsperamos que tenha amado o resultado. Até a próxima! ✨',
  },
};

const TEMPLATE_VARIABLES: { tag: string; label: string }[] = [
  { tag: '{{cliente}}', label: 'Nome do Cliente' },
  { tag: '{{servico}}', label: 'Serviço' },
  { tag: '{{data}}', label: 'Data' },
  { tag: '{{hora}}', label: 'Horário' },
  { tag: '{{profissional}}', label: 'Profissional' },
  { tag: '{{salao}}', label: 'Nome do Salão' },
  { tag: '{{valor}}', label: 'Valor (R$)' },
];

const REMINDER_HOURS_OPTIONS: { value: WhatsAppReminderHours; label: string }[] = [
  { value: 1, label: '1h antes' },
  { value: 2, label: '2h antes' },
  { value: 4, label: '4h antes' },
  { value: 24, label: '24h antes' },
];

function renderPreviewText(template: string, salonName: string): string {
  const sampleVars: Record<string, string> = {
    cliente: 'Cliente Teste',
    salao: salonName || 'Estúdio Exemplo',
    servico: 'Corte + Escova Modelada',
    profissional: 'Profissional Demo',
    data: '15/05/2026',
    hora: '14:30',
    valor: 'R$ 120,00',
  };

  let rendered = template;
  for (const [key, val] of Object.entries(sampleVars)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
    rendered = rendered.replace(regex, val);
  }
  return rendered.replace(/\{\{\s*[^}]+\s*\}\}/g, '').trim();
}

export const WhatsAppAutomationsPanel: React.FC<WhatsAppAutomationsPanelProps> = ({
  profile,
  primaryColor = '#10b981',
  onProfileUpdate,
}) => {
  const [automations, setAutomations] = useState<WhatsAppAutomations>(
    profile?.whatsappAutomations || DEFAULT_AUTOMATIONS
  );
  const [defaultTemplates, setDefaultTemplates] =
    useState<WhatsAppAutomations>(DEFAULT_AUTOMATIONS);
  const [reminderHours, setReminderHours] = useState<WhatsAppReminderHours>(
    profile?.whatsappReminderHours === 1 ||
      profile?.whatsappReminderHours === 2 ||
      profile?.whatsappReminderHours === 4 ||
      profile?.whatsappReminderHours === 24
      ? profile.whatsappReminderHours
      : 2
  );
  const [selectedTrigger, setSelectedTrigger] =
    useState<WhatsAppAutomationTriggerKey>('bookingConfirmed');
  const [isSaving, setIsSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let mounted = true;
    ApiService.getWhatsAppAutomations(profile?.id).then((res) => {
      if (!mounted || !res) return;
      if (res.automations) setAutomations(res.automations);
      if (res.defaults) setDefaultTemplates(res.defaults);
      if (res.preferences?.whatsappReminderHours) {
        setReminderHours(res.preferences.whatsappReminderHours);
      }
    });
    return () => {
      mounted = false;
    };
  }, [profile?.id]);

  const showSavedFeedback = (text: string) => {
    setSavedBanner(text);
    setTimeout(() => setSavedBanner(null), 2600);
  };

  const triggerDefinitions: {
    key: WhatsAppAutomationTriggerKey;
    title: string;
    subtitle: string;
    whenBadge: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }[] = [
    {
      key: 'bookingReceived',
      title: '1. Solicitação de Agendamento Recebida',
      subtitle: 'Enviada imediatamente quando o cliente solicita um horário pelo link público.',
      whenBadge: 'Ao agendar no link público (Pendente)',
      icon: Inbox,
    },
    {
      key: 'bookingConfirmed',
      title: '2. Agendamento Confirmado',
      subtitle: 'Disparada automaticamente assim que você aprova o horário na Esteira de Triagem.',
      whenBadge: 'Ao aprovar na triagem',
      icon: CheckCircle2,
    },
    {
      key: 'bookingCanceled',
      title: '3. Agendamento Cancelado',
      subtitle: 'Informa o cliente com educação caso o horário precise ser recusado ou cancelado.',
      whenBadge: 'Ao cancelar horário',
      icon: XCircle,
    },
    {
      key: 'appointmentReminder',
      title: '4. Lembrete Automático Anti-Faltas',
      subtitle:
        'Envia lembrete antes do atendimento permitindo que o cliente responda 1 (Confirmar) ou 2 (Cancelar).',
      whenBadge: `${reminderHours}h antes do horário`,
      icon: Bell,
    },
    {
      key: 'postServiceThanks',
      title: '5. Agradecimento Pós-Atendimento',
      subtitle: 'Mensagem de carinho e fidelização enviada ao concluir o atendimento no Checkout.',
      whenBadge: 'Ao finalizar no Checkout',
      icon: HeartHandshake,
    },
  ];

  const handleToggleTrigger = async (key: WhatsAppAutomationTriggerKey) => {
    const nextState: WhatsAppAutomations = {
      ...automations,
      [key]: {
        ...automations[key],
        enabled: !automations[key].enabled,
      },
    };
    setAutomations(nextState);
    setIsSaving(true);
    try {
      const res = await ApiService.updateWhatsAppAutomations(
        {
          automations: nextState,
          whatsappReminderHours: reminderHours,
        },
        profile?.id
      );
      if (res?.automations) {
        setAutomations(res.automations);
      }
      if (onProfileUpdate) {
        onProfileUpdate({
          whatsappAutomations: res?.automations || nextState,
          whatsappReminderHours: reminderHours,
        });
      }
      showSavedFeedback(
        nextState[key].enabled ? 'Gatilho ativado com sucesso!' : 'Gatilho desativado.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangeReminderHours = async (hours: WhatsAppReminderHours) => {
    setReminderHours(hours);
    setIsSaving(true);
    try {
      const res = await ApiService.updateWhatsAppAutomations(
        {
          automations,
          whatsappReminderHours: hours,
        },
        profile?.id
      );
      if (onProfileUpdate) {
        onProfileUpdate({
          whatsappAutomations: res?.automations || automations,
          whatsappReminderHours: hours,
        });
      }
      showSavedFeedback(`Antecedência do lembrete alterada para ${hours}h antes!`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTemplateTextChange = (text: string) => {
    setAutomations((prev) => ({
      ...prev,
      [selectedTrigger]: {
        ...prev[selectedTrigger],
        template: text,
      },
    }));
  };

  const handleInsertVariable = (tag: string) => {
    const currentTemplate = automations[selectedTrigger].template;
    const el = textareaRef.current;

    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const updated =
        currentTemplate.substring(0, start) + tag + currentTemplate.substring(end);
      handleTemplateTextChange(updated);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + tag.length, start + tag.length);
      }, 0);
    } else {
      handleTemplateTextChange(`${currentTemplate} ${tag}`);
    }
  };

  const handleRestoreDefault = () => {
    const defText = defaultTemplates[selectedTrigger].template;
    handleTemplateTextChange(defText);
    showSavedFeedback('Texto padrão restaurado. Clique em Salvar Alterações para confirmar.');
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      const res = await ApiService.updateWhatsAppAutomations(
        {
          automations,
          whatsappReminderHours: reminderHours,
        },
        profile?.id
      );
      if (res?.automations) {
        setAutomations(res.automations);
      }
      if (onProfileUpdate) {
        onProfileUpdate({
          whatsappAutomations: res?.automations || automations,
          whatsappReminderHours: reminderHours,
        });
      }
      showSavedFeedback('Todas as mensagens e gatilhos foram salvos com sucesso!');
    } finally {
      setIsSaving(false);
    }
  };

  const activeConfig = automations[selectedTrigger];
  const activeDef =
    triggerDefinitions.find((t) => t.key === selectedTrigger) || triggerDefinitions[0];
  const previewRendered = renderPreviewText(
    activeConfig.template,
    profile?.businessName || 'AgendaFlow Studio'
  );

  return (
    <div className="space-y-5">
      {/* Cabeçalho Informativo */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: `${primaryColor}12`,
              borderColor: `${primaryColor}35`,
              color: primaryColor,
            }}
          >
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Mensagens Automáticas & Momentos de Envio
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Escolha em quais momentos o WhatsApp do salão deve enviar mensagens sozinho e personalize o texto com variáveis dinâmicas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {savedBanner && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>{savedBanner}</span>
            </span>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAll}
            style={{ backgroundColor: primaryColor }}
            className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
          </button>
        </div>
      </div>

      {/* Layout Principal: Coluna Esquerda (5 Gatilhos) + Coluna Direita (Editor & Pré-visualização WhatsApp) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Lista dos 5 Momentos (Gatilhos) */}
        <div className="lg:col-span-5 space-y-2.5">
          {triggerDefinitions.map((item) => {
            const Icon = item.icon;
            const cfg = automations[item.key];
            const isSelected = selectedTrigger === item.key;

            return (
              <div
                key={item.key}
                onClick={() => setSelectedTrigger(item.key)}
                style={
                  isSelected
                    ? {
                        borderColor: primaryColor,
                        backgroundColor: '#FFFFFF',
                      }
                    : undefined
                }
                className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'shadow-sm ring-2 ring-emerald-500/15'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border mt-0.5"
                      style={{
                        backgroundColor: cfg.enabled ? `${primaryColor}15` : '#F8FAFC',
                        borderColor: cfg.enabled ? `${primaryColor}35` : '#E2E8F0',
                        color: cfg.enabled ? primaryColor : '#94a3b8',
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xs font-extrabold text-slate-900">{item.title}</h3>
                      </div>

                      <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        <Clock className="h-2.5 w-2.5 text-slate-400" />
                        {item.whenBadge}
                      </span>

                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Individual Ativo / Inativo */}
                  <div
                    className="flex flex-col items-end gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggleTrigger(item.key)}
                      style={{
                        backgroundColor: cfg.enabled ? primaryColor : '#cbd5e1',
                      }}
                      className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
                      title={cfg.enabled ? 'Desativar este envio' : 'Ativar este envio'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                          cfg.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span
                      className={`text-[10px] font-bold ${
                        cfg.enabled ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {cfg.enabled ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>
                </div>

                {/* Seletor de antecedência dentro do card de Lembrete */}
                {item.key === 'appointmentReminder' && cfg.enabled && (
                  <div
                    className="mt-3 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[11px] font-bold text-slate-700">
                      Enviar com antecedência de:
                    </span>
                    <div className="flex items-center gap-1">
                      {REMINDER_HOURS_OPTIONS.map((opt) => {
                        const activeHour = reminderHours === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleChangeReminderHours(opt.value)}
                            style={
                              activeHour
                                ? { backgroundColor: primaryColor, borderColor: primaryColor }
                                : undefined
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                              activeHour
                                ? 'text-white shadow-2xs'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Editor de Template + Pré-visualização em Tempo Real */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">{activeDef.title}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                    activeConfig.enabled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  {activeConfig.enabled ? 'Disparo Automático Ativo' : 'Disparo Desativado'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Quando dispara: <strong>{activeDef.whenBadge}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={handleRestoreDefault}
              className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
              <span>Restaurar texto padrão</span>
            </button>
          </div>

          {/* Botões Clicáveis de Variáveis Dinâmicas */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Clique em uma variável abaixo para inserir no texto:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.tag}
                  type="button"
                  onClick={() => handleInsertVariable(v.tag)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                  title={`Inserir ${v.label}`}
                >
                  <span className="font-bold" style={{ color: primaryColor }}>
                    +
                  </span>
                  <code className="font-mono text-[11px]">{v.tag}</code>
                  <span className="text-[10px] text-slate-500">({v.label})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Textarea do Template */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Texto da Mensagem (suporta *negrito* do WhatsApp):
            </label>
            <textarea
              ref={textareaRef}
              rows={7}
              value={activeConfig.template}
              onChange={(e) => handleTemplateTextChange(e.target.value)}
              placeholder="Digite a mensagem automática que será enviada ao cliente..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs font-medium text-slate-900 leading-relaxed focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Pré-visualização em Tempo Real estilo balão de WhatsApp */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-extrabold text-slate-900">
                  Pré-visualização em Tempo Real (Como o cliente recebe)
                </span>
              </div>
              <span className="text-[11px] text-slate-500">
                Exemplo: Maria Silva • Corte + Escova • 14:30
              </span>
            </div>

            <div className="rounded-xl border border-emerald-200/80 bg-[#FFFFFF] p-4 shadow-2xs">
              <div className="whitespace-pre-wrap text-xs text-slate-800 leading-relaxed font-sans">
                {previewRendered}
              </div>
              <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-slate-400 tabular-nums">
                <span>14:30</span>
                <Check className="h-3 w-3 text-emerald-600" />
              </div>
            </div>
          </div>

          {/* Rodapé de Ação */}
          <div className="flex items-center justify-between pt-1 border-t border-[#E2E8F0]">
            <span className="text-[11px] text-slate-500">
              As variáveis <code className="font-mono">{'{{...}}'}</code> são trocadas pelos dados reais de cada agendamento no momento do envio.
            </span>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAll}
              style={{ backgroundColor: primaryColor }}
              className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
