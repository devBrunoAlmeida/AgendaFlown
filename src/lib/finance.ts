import {
  Transaction,
  Appointment,
  FinancialSummary,
  PaymentMethod,
  Professional,
} from '../types';

export function isTransactionActive(tx: Transaction): boolean {
  return (tx.status || 'ATIVO') === 'ATIVO' && !tx.deletedAt;
}

export function calculateFinancialSummary(
  transactions: Transaction[],
  appointments: Appointment[],
  selectedMonthYear: string, // "YYYY-MM"
  professionals: Professional[] = []
): FinancialSummary {
  // 1. Filtra exclusivamente transações ATIVAS do mês selecionado (ignora ESTORNADO)
  const activeMonthTransactions = transactions.filter(
    (t) => t.date.startsWith(selectedMonthYear) && isTransactionActive(t)
  );

  // Mapa rápido de agendamentos do salão para enriquecer nome do serviço/profissional se necessário
  const appointmentById = new Map<string, Appointment>();
  appointments.forEach((a) => appointmentById.set(a.id, a));

  let totalInflow = 0;
  let totalOutflow = 0;

  const paymentTotals: Record<PaymentMethod, { total: number; count: number }> = {
    PIX: { total: 0, count: 0 },
    CREDITO: { total: 0, count: 0 },
    DEBITO: { total: 0, count: 0 },
    DINHEIRO: { total: 0, count: 0 },
  };

  // Ranking de Serviços e Desempenho por Profissional derivados da MESMA FONTE ÚNICA DA VERDADE (transações de ENTRADA ATIVAS)
  const serviceStats: Record<string, { count: number; totalRevenue: number }> = {};
  const profStats: Record<
    string,
    { count: number; totalRevenue: number; name: string; color: string }
  > = {};

  const profLookupById = new Map<string, Professional>();
  const profLookupByName = new Map<string, Professional>();
  professionals.forEach((p) => {
    profLookupById.set(p.id, p);
    profLookupByName.set(p.name.toLowerCase().trim(), p);
    profStats[p.id] = {
      name: p.name,
      count: 0,
      totalRevenue: 0,
      color: p.color || '#10b981',
    };
  });

  // Conjunto de atendimentos/transações de receita faturadas para cálculo fiel do Ticket Médio
  let activeInflowTicketsCount = 0;
  const countedAppointmentIdsForTicket = new Set<string>();

  activeMonthTransactions.forEach((t) => {
    if (t.type === 'ENTRADA') {
      totalInflow += t.amount;

      const method: PaymentMethod =
        t.paymentMethod && paymentTotals[t.paymentMethod] ? t.paymentMethod : 'PIX';
      paymentTotals[method].total += t.amount;
      paymentTotals[method].count += 1;

      const linkedApp = t.appointmentId ? appointmentById.get(t.appointmentId) : undefined;

      // Contagem de tickets: se vinculado a um atendimento, conta 1 ticket por atendimento faturado; se avulso, 1 por entrada
      if (t.appointmentId) {
        if (!countedAppointmentIdsForTicket.has(t.appointmentId)) {
          countedAppointmentIdsForTicket.add(t.appointmentId);
          activeInflowTicketsCount += 1;
        }
      } else {
        activeInflowTicketsCount += 1;
      }

      // Determina o Serviço ou Item de Receita desta transação ATIVA
      let serviceLabel = linkedApp?.serviceName || '';
      if (!serviceLabel) {
        if (t.category === 'SERVICO') {
          const matchParen = t.description.match(/\(([^)]+)\)/);
          const matchAfterColon = t.description.split(':')[1]?.split('-')[0]?.trim();
          serviceLabel =
            (matchParen && matchParen[1]?.trim()) ||
            matchAfterColon ||
            t.description.trim();
        } else if (t.category === 'PRODUTO') {
          serviceLabel = linkedApp?.serviceName
            ? `${linkedApp.serviceName} (Produtos)`
            : 'Produtos / Home Care';
        } else {
          serviceLabel = t.description.trim() || 'Receita Avulsa';
        }
      }

      // Se for um produto extra do mesmo agendamento, soma a receita no serviço sem inflar a contagem de atendimentos daquele serviço
      const isExtraProductForSameApp =
        Boolean(t.appointmentId) && t.category === 'PRODUTO' && Boolean(linkedApp?.serviceName);
      const targetServiceName = isExtraProductForSameApp
        ? linkedApp!.serviceName
        : serviceLabel;

      if (!serviceStats[targetServiceName]) {
        serviceStats[targetServiceName] = { count: 0, totalRevenue: 0 };
      }
      if (!isExtraProductForSameApp) {
        serviceStats[targetServiceName].count += 1;
      }
      serviceStats[targetServiceName].totalRevenue += t.amount;

      // Determina o Profissional desta transação ATIVA
      const rawProfId = t.professionalId || linkedApp?.professionalId;
      const rawProfName = t.professionalName || linkedApp?.professionalName;
      const matchedProf =
        (rawProfId ? profLookupById.get(rawProfId) : undefined) ||
        (rawProfName ? profLookupByName.get(rawProfName.toLowerCase().trim()) : undefined);

      const pId = matchedProf?.id || rawProfId || 'unassigned';
      const pName =
        matchedProf?.name ||
        rawProfName ||
        (professionals[0]?.name ? professionals[0].name : 'Equipe do Salão');
      const finalProfKey = matchedProf?.id || rawProfId || professionals[0]?.id || pId;

      if (!profStats[finalProfKey]) {
        profStats[finalProfKey] = {
          name: pName,
          count: 0,
          totalRevenue: 0,
          color: matchedProf?.color || professionals[0]?.color || '#10b981',
        };
      }
      if (!isExtraProductForSameApp) {
        profStats[finalProfKey].count += 1;
      }
      profStats[finalProfKey].totalRevenue += t.amount;
    } else {
      totalOutflow += t.amount;
    }
  });

  const netBalance = totalInflow - totalOutflow;

  const averageTicket =
    activeInflowTicketsCount > 0 ? totalInflow / activeInflowTicketsCount : 0;

  // Projected revenue from CONFIRMED upcoming appointments in this month
  const confirmedThisMonth = appointments.filter(
    (a) => a.status === 'CONFIRMADO' && a.date.startsWith(selectedMonthYear) && !a.deletedAt
  );
  const projectedRevenue = confirmedThisMonth.reduce(
    (acc, a) => acc + a.servicePrice,
    0
  );

  // Method distribution calculation
  const paymentMethodLabels: Record<PaymentMethod, string> = {
    PIX: 'PIX Instantâneo',
    CREDITO: 'Cartão de Crédito',
    DEBITO: 'Cartão de Débito',
    DINHEIRO: 'Dinheiro em Espécie',
  };

  const paymentMethodDistribution = (
    Object.keys(paymentTotals) as PaymentMethod[]
  ).map((method) => {
    const data = paymentTotals[method];
    const percentage = totalInflow > 0 ? (data.total / totalInflow) * 100 : 0;
    return {
      method,
      label: paymentMethodLabels[method],
      total: data.total,
      count: data.count,
      percentage: Number(percentage.toFixed(1)),
    };
  });

  const topServices = Object.entries(serviceStats)
    .filter(([, stats]) => stats.totalRevenue > 0)
    .map(([serviceName, stats]) => ({
      serviceName,
      count: Math.max(1, stats.count),
      totalRevenue: stats.totalRevenue,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  const teamPerformance = Object.entries(profStats)
    .filter(([, stats]) => stats.totalRevenue > 0 || professionals.some((p) => p.name === stats.name))
    .map(([profId, stats]) => ({
      professionalId: profId,
      professionalName: stats.name,
      count: stats.count,
      totalRevenue: stats.totalRevenue,
      color: stats.color,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  return {
    totalInflow,
    totalOutflow,
    netBalance,
    averageTicket,
    projectedRevenue,
    paymentMethodDistribution,
    topServices,
    teamPerformance,
  };
}

export function exportTransactionsToCSV(transactions: Transaction[]): void {
  const headers = [
    'ID',
    'Data',
    'Status',
    'Tipo',
    'Categoria',
    'Descrição',
    'Valor (R$)',
    'Forma de Pagamento',
    'Motivo do Estorno',
    'Estornado Por',
    'Data/Hora do Estorno',
  ];
  const rows = transactions.map((t) => [
    t.id,
    t.date,
    t.status || 'ATIVO',
    t.type,
    t.category,
    `"${t.description.replace(/"/g, '""')}"`,
    t.amount.toFixed(2),
    t.paymentMethod || 'N/A',
    `"${(t.reversalReason || '').replace(/"/g, '""')}"`,
    `"${(t.reversedBy || '').replace(/"/g, '""')}"`,
    t.reversedAt || '',
  ]);

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    `agendaflow_livro_caixa_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
