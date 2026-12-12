import { WhatsAppAutomations } from '../../../src/types';

export interface WhatsAppTemplateVariables {
  cliente?: string;
  salao?: string;
  servico?: string;
  profissional?: string;
  data?: string;
  hora?: string;
  valor?: number | string;
}

export function formatCurrencyBRL(val?: number | string): string {
  if (val === undefined || val === null || val === '') return 'R$ 0,00';
  if (typeof val === 'string' && val.trim().startsWith('R$')) {
    return val.trim();
  }
  const num = typeof val === 'number' ? val : Number(val);
  const safe = !isNaN(num) ? num : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function formatDateToBR(dateStr?: string): string {
  if (!dateStr) return '';
  if (dateStr.includes('/')) return dateStr;
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function getDefaultWhatsAppAutomations(): WhatsAppAutomations {
  return {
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
}

export function mergeWhatsAppAutomations(
  custom?: Partial<WhatsAppAutomations> | null,
  legacyPrefs?: {
    whatsappAutoConfirm?: boolean;
    whatsappReminderEnabled?: boolean;
  }
): WhatsAppAutomations {
  const defaults = getDefaultWhatsAppAutomations();

  const autoConfirmFallback =
    legacyPrefs?.whatsappAutoConfirm !== undefined ? legacyPrefs.whatsappAutoConfirm : true;
  const reminderFallback =
    legacyPrefs?.whatsappReminderEnabled !== undefined ? legacyPrefs.whatsappReminderEnabled : true;

  return {
    bookingReceived: {
      enabled: custom?.bookingReceived?.enabled ?? defaults.bookingReceived.enabled,
      template:
        custom?.bookingReceived?.template && custom.bookingReceived.template.trim().length > 0
          ? custom.bookingReceived.template
          : defaults.bookingReceived.template,
    },
    bookingConfirmed: {
      enabled:
        custom?.bookingConfirmed?.enabled ??
        (autoConfirmFallback ? defaults.bookingConfirmed.enabled : false),
      template:
        custom?.bookingConfirmed?.template && custom.bookingConfirmed.template.trim().length > 0
          ? custom.bookingConfirmed.template
          : defaults.bookingConfirmed.template,
    },
    bookingCanceled: {
      enabled:
        custom?.bookingCanceled?.enabled ??
        (autoConfirmFallback ? defaults.bookingCanceled.enabled : false),
      template:
        custom?.bookingCanceled?.template && custom.bookingCanceled.template.trim().length > 0
          ? custom.bookingCanceled.template
          : defaults.bookingCanceled.template,
    },
    appointmentReminder: {
      enabled:
        custom?.appointmentReminder?.enabled ??
        (reminderFallback ? defaults.appointmentReminder.enabled : false),
      template:
        custom?.appointmentReminder?.template &&
        custom.appointmentReminder.template.trim().length > 0
          ? custom.appointmentReminder.template
          : defaults.appointmentReminder.template,
    },
    postServiceThanks: {
      enabled: custom?.postServiceThanks?.enabled ?? defaults.postServiceThanks.enabled,
      template:
        custom?.postServiceThanks?.template && custom.postServiceThanks.template.trim().length > 0
          ? custom.postServiceThanks.template
          : defaults.postServiceThanks.template,
    },
  };
}

/**
 * Substitui todas as variáveis {{cliente}}, {{salao}}, {{servico}}, {{profissional}}, {{data}}, {{hora}}, {{valor}}
 * com formatação BRL/data brasileira e remove tags remanescentes não preenchidas.
 */
export function renderWhatsAppTemplate(
  template: string,
  vars: WhatsAppTemplateVariables
): string {
  const safeVars: Record<string, string> = {
    cliente: (vars.cliente || 'Cliente').trim(),
    salao: (vars.salao || 'Nosso Espaço').trim(),
    servico: (vars.servico || 'Atendimento').trim(),
    profissional: (vars.profissional || 'Equipe Especializada').trim(),
    data: formatDateToBR(vars.data) || 'Hoje',
    hora: (vars.hora || '00:00').trim(),
    valor: formatCurrencyBRL(vars.valor),
  };

  let rendered = template;

  for (const [key, val] of Object.entries(safeVars)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
    rendered = rendered.replace(regex, val);
  }

  // Remove eventuais variáveis desconhecidas {{...}} que tenham sobrado
  rendered = rendered.replace(/\{\{\s*[^}]+\s*\}\}/g, '');

  return rendered.trim();
}
