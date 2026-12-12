import { Appointment, UserProfile, DailyCashClosing } from '../types';

export function formatBRL(amount: number | string | undefined | null): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  const safe = !isNaN(num) && num !== null && num !== undefined ? num : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function formatDisplayPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function cleanPhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Generates WhatsApp link when the professional confirms an appointment.
 */
export function createAppointmentApprovedWhatsAppLink(
  appointment: Appointment,
  profile: UserProfile
): string {
  const phone = cleanPhone(appointment.clientPhone);
  const formattedDate = formatDateBR(appointment.date);
  const formattedPrice = formatBRL(appointment.servicePrice);

  const message = [
    `✨ *Agendamento Confirmado!* ✨`,
    ``,
    `Olá, *${appointment.clientName}*! Tudo bem?`,
    `Seu agendamento foi *CONFIRMADO* com sucesso pela equipe do *${profile.businessName}*.`,
    ``,
    `🗓️ *Data:* ${formattedDate}`,
    `⏰ *Horário:* ${appointment.startTime} às ${appointment.endTime}`,
    `💆 *Serviço:* ${appointment.serviceName} (${appointment.serviceDuration} min)`,
    appointment.professionalName ? `👤 *Profissional:* ${appointment.professionalName}` : null,
    `💰 *Valor:* ${formattedPrice}`,
    `📍 *Local:* ${profile.address} - ${profile.city}`,
    ``,
    `Qualquer dúvida ou necessidade de reagendamento prévio, estou à disposição por aqui!`,
    `Aguardamos você com muito carinho! ❤️`,
  ].filter((line) => line !== null).join('\n');

  return `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates WhatsApp link for client to notify professional after requesting online.
 */
export function createAppointmentRequestWhatsAppLink(
  appointment: Appointment,
  profile: UserProfile
): string {
  const phone = cleanPhone(profile.phone);
  const formattedDate = formatDateBR(appointment.date);

  const message = [
    `Olá, equipe do *${profile.businessName}*! 👋`,
    `Acabei de fazer uma solicitação de agendamento pelo seu link público:`,
    ``,
    `👤 *Cliente:* ${appointment.clientName}`,
    `💆 *Serviço:* ${appointment.serviceName}`,
    `✨ *Profissional:* ${appointment.professionalName || 'Sem preferência (Primeiro disponível)'}`,
    `🗓️ *Data desejada:* ${formattedDate}`,
    `⏰ *Horário:* ${appointment.startTime}`,
    ``,
    `Fico no aguardo da sua confirmação! Muito obrigado(a).`,
  ].join('\n');

  return `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates WhatsApp link if professional needs to decline/reschedule.
 */
export function createAppointmentRejectedWhatsAppLink(
  appointment: Appointment,
  profile: UserProfile,
  reason?: string
): string {
  const phone = cleanPhone(appointment.clientPhone);
  const formattedDate = formatDateBR(appointment.date);

  const message = [
    `Olá, *${appointment.clientName}*! Tudo bem?`,
    `Referente à sua solicitação de agendamento para *${formattedDate}* às *${appointment.startTime}* (${appointment.serviceName}${appointment.professionalName ? ` com ${appointment.professionalName}` : ''}):`,
    ``,
    reason
      ? `Infelizmente não teremos disponibilidade neste horário pelo seguinte motivo: _${reason}_.`
      : `Infelizmente ocorreu um conflito imprevisto de agenda para esse horário específico.`,
    ``,
    `Gostaria de verificar outro horário disponível para atendê-lo(a)?`,
    `Você pode conferir as opções atualizadas ou falar com a gente por aqui! 🌸`,
  ].join('\n');

  return `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates WhatsApp reminder link.
 */
export function createAppointmentReminderWhatsAppLink(
  appointment: Appointment,
  profile: UserProfile
): string {
  const phone = cleanPhone(appointment.clientPhone);
  const formattedDate = formatDateBR(appointment.date);

  const message = [
    `⏰ *Lembrete de Atendimento* - ${profile.businessName}`,
    ``,
    `Olá, *${appointment.clientName}*! Passando para lembrar do seu atendimento amanhã:`,
    ``,
    `🗓️ *Data:* ${formattedDate}`,
    `⏰ *Horário:* ${appointment.startTime}`,
    `💆 *Serviço:* ${appointment.serviceName}`,
    appointment.professionalName ? `👤 *Profissional:* ${appointment.professionalName}` : null,
    `📍 *Local:* ${profile.address}`,
    ``,
    `Por favor, nos avise caso ocorra qualquer imprevisto. Até breve! ✨`,
  ].filter((line) => line !== null).join('\n');

  return `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates WhatsApp message and link for Daily Cash Register Closing summary report.
 */
export function createDailyClosingWhatsAppText(
  closing: DailyCashClosing,
  salonName: string
): string {
  const formattedDate = formatDateBR(closing.date);
  const formattedInflow = formatBRL(closing.totalInflow);
  const formattedOutflow = formatBRL(closing.totalOutflow);
  const formattedNet = formatBRL(closing.netBalance);
  const formattedOpening = formatBRL(closing.openingBalance);
  const formattedExpected = formatBRL(closing.cashExpected);
  const formattedCounted = formatBRL(closing.cashCounted);

  const diffText =
    closing.cashDifference === 0
      ? '✅ Caixa Bateu Perfeitamente (Diferença: R$ 0,00)'
      : closing.cashDifference > 0
      ? `📈 Sobra no Caixa: +${formatBRL(closing.cashDifference)}`
      : `⚠️ Falta no Caixa: ${formatBRL(closing.cashDifference)}`;

  const breakdownLines = closing.paymentBreakdown
    .filter((b) => b.amount > 0)
    .map((b) => `• ${b.label}: ${formatBRL(b.amount)} (${b.count}x)`)
    .join('\n');

  const lines = [
    `📊 *FECHAMENTO DE CAIXA DIÁRIO*`,
    `🏢 *${salonName}*`,
    `📅 *Data:* ${formattedDate}`,
    `👤 *Responsável:* ${closing.closedBy}`,
    `⏰ *Horário:* ${new Date(closing.closedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    ``,
    `📈 *Total de Entradas:* ${formattedInflow}`,
    `📉 *Total de Despesas/Saídas:* ${formattedOutflow}`,
    `💰 *RESULTADO LÍQUIDO DO DIA:* ${formattedNet}`,
    `💇 *Atendimentos Finalizados:* ${closing.appointmentsCount} clientes`,
    ``,
    `💳 *Meios de Pagamento Recebidos:*`,
    breakdownLines || '• Nenhum recebimento registrado',
    ``,
    `💵 *Conferência de Gaveta (Dinheiro Físico):*`,
    `• Fundo de Troco Inicial: ${formattedOpening}`,
    `• Dinheiro Esperado: ${formattedExpected}`,
    `• Dinheiro Contado na Gaveta: ${formattedCounted}`,
    `• ${diffText}`,
    closing.notes ? `\n📝 *Observações:* ${closing.notes}` : '',
    ``,
    `_Relatório gerado pelo AgendaFlow Pro_`,
  ].filter(Boolean);

  return lines.join('\n');
}

export function createDailyClosingWhatsAppLink(
  closing: DailyCashClosing,
  salonName: string,
  targetPhone?: string
): string {
  const text = createDailyClosingWhatsAppText(closing, salonName);
  const cleanTarget = targetPhone ? cleanPhone(targetPhone) : '';
  if (cleanTarget) {
    return `https://wa.me/55${cleanTarget}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

