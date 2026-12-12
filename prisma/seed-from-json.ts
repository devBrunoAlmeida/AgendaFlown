import fs from 'fs';
import path from 'path';
import { prisma } from '../server/lib/prisma';
import { DatabaseSchema } from '../server/db';

const DB_FILE = path.resolve(process.cwd(), 'data', 'database.json');
const EXAMPLE_DB_FILE = path.resolve(process.cwd(), 'data', 'database.example.json');

async function seedFromJson() {
  const sourceFile = fs.existsSync(DB_FILE)
    ? DB_FILE
    : fs.existsSync(EXAMPLE_DB_FILE)
    ? EXAMPLE_DB_FILE
    : null;

  if (!sourceFile) {
    console.log(
      '[Seed JSON -> Postgres] Nenhum arquivo data/database.json ou data/database.example.json encontrado. Nada a importar.'
    );
    return;
  }

  console.log(`[Seed JSON -> Postgres] Lendo ${path.relative(process.cwd(), sourceFile)}...`);
  const raw = fs.readFileSync(sourceFile, 'utf-8');
  const data: DatabaseSchema = JSON.parse(raw);

  // 1. Salons
  for (const salon of data.salons || []) {
    await prisma.salon.upsert({
      where: { id: salon.id },
      update: {
        name: salon.name,
        businessName: salon.businessName,
        businessType: salon.businessType || null,
        slug: salon.slug,
        profession: salon.profession,
        phone: salon.phone,
        email: salon.email,
        address: salon.address,
        city: salon.city,
        avatarUrl: salon.avatarUrl || null,
        coverUrl: salon.coverUrl || null,
        bio: salon.bio,
        pixKey: salon.pixKey || null,
        primaryColor: salon.primaryColor || '#10b981',
        secondaryColor: salon.secondaryColor || '#0f766e',
        ownerUserId: salon.ownerUserId || null,
        whatsappInstanceName: salon.whatsappInstanceName || null,
        whatsappStatus: salon.whatsappStatus || 'DISCONNECTED',
        whatsappPhone: salon.whatsappPhone || null,
        whatsappAutoConfirm: salon.whatsappAutoConfirm ?? true,
        whatsappReminderEnabled: salon.whatsappReminderEnabled ?? true,
        whatsappReminderHours: salon.whatsappReminderHours ?? 2,
        whatsappLastConnectedAt: salon.whatsappLastConnectedAt
          ? new Date(salon.whatsappLastConnectedAt)
          : null,
        whatsappAutomations: (salon.whatsappAutomations as any) || undefined,
      },
      create: {
        id: salon.id,
        name: salon.name,
        businessName: salon.businessName,
        businessType: salon.businessType || null,
        slug: salon.slug,
        profession: salon.profession,
        phone: salon.phone,
        email: salon.email,
        address: salon.address,
        city: salon.city,
        avatarUrl: salon.avatarUrl || null,
        coverUrl: salon.coverUrl || null,
        bio: salon.bio,
        pixKey: salon.pixKey || null,
        primaryColor: salon.primaryColor || '#10b981',
        secondaryColor: salon.secondaryColor || '#0f766e',
        ownerUserId: salon.ownerUserId || null,
        whatsappInstanceName: salon.whatsappInstanceName || null,
        whatsappStatus: salon.whatsappStatus || 'DISCONNECTED',
        whatsappPhone: salon.whatsappPhone || null,
        whatsappAutoConfirm: salon.whatsappAutoConfirm ?? true,
        whatsappReminderEnabled: salon.whatsappReminderEnabled ?? true,
        whatsappReminderHours: salon.whatsappReminderHours ?? 2,
        whatsappLastConnectedAt: salon.whatsappLastConnectedAt
          ? new Date(salon.whatsappLastConnectedAt)
          : null,
        whatsappAutomations: (salon.whatsappAutomations as any) || undefined,
      },
    });
  }

  // 2. UserAccounts
  for (const acc of data.accounts || []) {
    await prisma.userAccount.upsert({
      where: { email: acc.email.toLowerCase().trim() },
      update: {
        name: acc.name,
        password: acc.password || '123',
        role: acc.role,
        avatarUrl: acc.avatarUrl || null,
        phone: acc.phone || null,
        professionalId: acc.professionalId || null,
        salonId: acc.salonId || null,
      },
      create: {
        id: acc.id,
        name: acc.name,
        email: acc.email.toLowerCase().trim(),
        password: acc.password || '123',
        role: acc.role,
        avatarUrl: acc.avatarUrl || null,
        phone: acc.phone || null,
        professionalId: acc.professionalId || null,
        salonId: acc.salonId || null,
        createdAt: acc.createdAt || new Date().toISOString(),
      },
    });
  }

  const validSalonIds = new Set((data.salons || []).map((s) => s.id));

  // 3. Professionals
  for (const prof of data.professionals || []) {
    const safeSalonId = prof.salonId && validSalonIds.has(prof.salonId) ? prof.salonId : null;
    await prisma.professional.upsert({
      where: { id: prof.id },
      update: {
        salonId: safeSalonId,
        name: prof.name,
        role: prof.role,
        phone: prof.phone || null,
        email: prof.email || null,
        avatarUrl: prof.avatarUrl || null,
        bio: prof.bio || null,
        services: prof.services || ['*'],
        isActive: prof.isActive,
        color: prof.color || '#10b981',
      },
      create: {
        id: prof.id,
        salonId: safeSalonId,
        name: prof.name,
        role: prof.role,
        phone: prof.phone || null,
        email: prof.email || null,
        avatarUrl: prof.avatarUrl || null,
        bio: prof.bio || null,
        services: prof.services || ['*'],
        isActive: prof.isActive,
        color: prof.color || '#10b981',
      },
    });
  }

  // 4. Services
  for (const srv of data.services || []) {
    const safeSalonId = srv.salonId && validSalonIds.has(srv.salonId) ? srv.salonId : null;
    await prisma.service.upsert({
      where: { id: srv.id },
      update: {
        salonId: safeSalonId,
        name: srv.name,
        description: srv.description || '',
        durationMinutes: srv.durationMinutes || 45,
        price: srv.price,
        category: srv.category || 'Geral',
        isActive: srv.isActive,
        color: srv.color || null,
      },
      create: {
        id: srv.id,
        salonId: safeSalonId,
        name: srv.name,
        description: srv.description || '',
        durationMinutes: srv.durationMinutes || 45,
        price: srv.price,
        category: srv.category || 'Geral',
        isActive: srv.isActive,
        color: srv.color || null,
      },
    });
  }

  // 5. BusinessHours
  for (const bh of data.businessHours || []) {
    await prisma.businessHour.upsert({
      where: { id: bh.id },
      update: {
        dayOfWeek: bh.dayOfWeek,
        isOpen: bh.isOpen,
        startTime: bh.startTime,
        endTime: bh.endTime,
        hasBreak: bh.hasBreak,
        breakStart: bh.breakStart || null,
        breakEnd: bh.breakEnd || null,
      },
      create: {
        id: bh.id,
        dayOfWeek: bh.dayOfWeek,
        isOpen: bh.isOpen,
        startTime: bh.startTime,
        endTime: bh.endTime,
        hasBreak: bh.hasBreak,
        breakStart: bh.breakStart || null,
        breakEnd: bh.breakEnd || null,
      },
    });
  }

  // 6. ScheduleBlocks
  for (const blk of data.scheduleBlocks || []) {
    const safeSalonId = blk.salonId && validSalonIds.has(blk.salonId) ? blk.salonId : null;
    await prisma.scheduleBlock.upsert({
      where: { id: blk.id },
      update: {
        salonId: safeSalonId,
        professionalId: blk.professionalId || null,
        title: blk.title,
        date: blk.date,
        startTime: blk.startTime,
        endTime: blk.endTime,
        isAllDay: blk.isAllDay,
        notes: blk.notes || null,
      },
      create: {
        id: blk.id,
        salonId: safeSalonId,
        professionalId: blk.professionalId || null,
        title: blk.title,
        date: blk.date,
        startTime: blk.startTime,
        endTime: blk.endTime,
        isAllDay: blk.isAllDay,
        notes: blk.notes || null,
      },
    });
  }

  // 7. Appointments
  for (const app of data.appointments || []) {
    const safeSalonId = app.salonId && validSalonIds.has(app.salonId) ? app.salonId : null;
    await prisma.appointment.upsert({
      where: { id: app.id },
      update: {
        salonId: safeSalonId,
        clientName: app.clientName,
        clientPhone: app.clientPhone,
        clientEmail: app.clientEmail || null,
        serviceId: app.serviceId,
        serviceName: app.serviceName,
        serviceDuration: app.serviceDuration || 45,
        servicePrice: app.servicePrice || 0,
        professionalId: app.professionalId || null,
        professionalName: app.professionalName || null,
        date: app.date,
        startTime: app.startTime,
        endTime: app.endTime,
        status: app.status,
        notes: app.notes || null,
        lgpdConsent: app.lgpdConsent ?? true,
        lgpdConsentAt: app.lgpdConsentAt || null,
        isAnonymized: app.isAnonymized ?? false,
        completedAt: app.completedAt || null,
        paymentMethod: app.paymentMethod || null,
        finalAmount: app.finalAmount ?? null,
        transactionId: app.transactionId || null,
        deletedAt: app.deletedAt ? new Date(app.deletedAt) : null,
        deletedByUserId: app.deletedByUserId || null,
      },
      create: {
        id: app.id,
        salonId: safeSalonId,
        clientName: app.clientName,
        clientPhone: app.clientPhone,
        clientEmail: app.clientEmail || null,
        serviceId: app.serviceId,
        serviceName: app.serviceName,
        serviceDuration: app.serviceDuration || 45,
        servicePrice: app.servicePrice || 0,
        professionalId: app.professionalId || null,
        professionalName: app.professionalName || null,
        date: app.date,
        startTime: app.startTime,
        endTime: app.endTime,
        status: app.status,
        notes: app.notes || null,
        lgpdConsent: app.lgpdConsent ?? true,
        lgpdConsentAt: app.lgpdConsentAt || null,
        isAnonymized: app.isAnonymized ?? false,
        createdAt: app.createdAt || new Date().toISOString(),
        completedAt: app.completedAt || null,
        paymentMethod: app.paymentMethod || null,
        finalAmount: app.finalAmount ?? null,
        transactionId: app.transactionId || null,
        deletedAt: app.deletedAt ? new Date(app.deletedAt) : null,
        deletedByUserId: app.deletedByUserId || null,
      },
    });
  }

  // 8. Transactions
  for (const tx of data.transactions || []) {
    const safeSalonId = tx.salonId && validSalonIds.has(tx.salonId) ? tx.salonId : null;
    await prisma.transaction.upsert({
      where: { id: tx.id },
      update: {
        salonId: safeSalonId,
        appointmentId: tx.appointmentId || null,
        professionalId: tx.professionalId || null,
        professionalName: tx.professionalName || null,
        type: tx.type,
        category: tx.category,
        description: tx.description,
        amount: tx.amount,
        paymentMethod: tx.paymentMethod || null,
        date: tx.date,
        status: tx.status || (tx.deletedAt ? 'ESTORNADO' : 'ATIVO'),
        reversedAt: tx.reversedAt ? new Date(tx.reversedAt) : null,
        reversedBy: tx.reversedBy || null,
        reversalReason: tx.reversalReason || null,
        deletedAt: tx.deletedAt ? new Date(tx.deletedAt) : null,
        deletedByUserId: tx.deletedByUserId || null,
      },
      create: {
        id: tx.id,
        salonId: safeSalonId,
        appointmentId: tx.appointmentId || null,
        professionalId: tx.professionalId || null,
        professionalName: tx.professionalName || null,
        type: tx.type,
        category: tx.category,
        description: tx.description,
        amount: tx.amount,
        paymentMethod: tx.paymentMethod || null,
        date: tx.date,
        createdAt: tx.createdAt || new Date().toISOString(),
        status: tx.status || (tx.deletedAt ? 'ESTORNADO' : 'ATIVO'),
        reversedAt: tx.reversedAt ? new Date(tx.reversedAt) : null,
        reversedBy: tx.reversedBy || null,
        reversalReason: tx.reversalReason || null,
        deletedAt: tx.deletedAt ? new Date(tx.deletedAt) : null,
        deletedByUserId: tx.deletedByUserId || null,
      },
    });
  }

  // 9. DailyClosings
  for (const closing of data.dailyClosings || []) {
    const safeSalonId = closing.salonId && validSalonIds.has(closing.salonId) ? closing.salonId : null;
    await prisma.dailyCashClosing.upsert({
      where: { id: closing.id },
      update: {
        salonId: safeSalonId,
        date: closing.date,
        closedAt: closing.closedAt,
        closedBy: closing.closedBy,
        openingBalance: closing.openingBalance || 0,
        totalInflow: closing.totalInflow || 0,
        totalOutflow: closing.totalOutflow || 0,
        netBalance: closing.netBalance || 0,
        appointmentsCount: closing.appointmentsCount || 0,
        paymentBreakdown: closing.paymentBreakdown as any,
        cashExpected: closing.cashExpected || 0,
        cashCounted: closing.cashCounted || 0,
        cashDifference: closing.cashDifference || 0,
        notes: closing.notes || null,
        status: closing.status || 'FECHADO',
      },
      create: {
        id: closing.id,
        salonId: safeSalonId,
        date: closing.date,
        closedAt: closing.closedAt,
        closedBy: closing.closedBy,
        openingBalance: closing.openingBalance || 0,
        totalInflow: closing.totalInflow || 0,
        totalOutflow: closing.totalOutflow || 0,
        netBalance: closing.netBalance || 0,
        appointmentsCount: closing.appointmentsCount || 0,
        paymentBreakdown: closing.paymentBreakdown as any,
        cashExpected: closing.cashExpected || 0,
        cashCounted: closing.cashCounted || 0,
        cashDifference: closing.cashDifference || 0,
        notes: closing.notes || null,
        status: closing.status || 'FECHADO',
      },
    });
  }

  // 10. Vouchers
  for (const vch of data.vouchers || []) {
    await prisma.discountVoucher.upsert({
      where: { code: vch.code },
      update: {
        description: vch.description || '',
        discountType: vch.discountType,
        discountValue: vch.discountValue,
        maxUses: vch.maxUses ?? null,
        usedCount: vch.usedCount || 0,
        validUntil: vch.validUntil || null,
        isActive: vch.isActive,
      },
      create: {
        id: vch.id,
        code: vch.code,
        description: vch.description || '',
        discountType: vch.discountType,
        discountValue: vch.discountValue,
        maxUses: vch.maxUses ?? null,
        usedCount: vch.usedCount || 0,
        validUntil: vch.validUntil || null,
        isActive: vch.isActive,
        createdAt: vch.createdAt || new Date().toISOString(),
      },
    });
  }

  // 11. PlatformConfig
  if (data.platformSettings || data.subscription) {
    await prisma.platformConfig.upsert({
      where: { id: 'global' },
      update: {
        trialEnabled: data.platformSettings?.trialEnabled ?? true,
        trialPeriodDays: data.platformSettings?.trialPeriodDays ?? 14,
        billingCycleDays: data.platformSettings?.billingCycleDays ?? 30,
        pricing: (data.platformSettings?.pricing || {}) as any,
        subscription: (data.subscription || {}) as any,
      },
      create: {
        id: 'global',
        trialEnabled: data.platformSettings?.trialEnabled ?? true,
        trialPeriodDays: data.platformSettings?.trialPeriodDays ?? 14,
        billingCycleDays: data.platformSettings?.billingCycleDays ?? 30,
        pricing: (data.platformSettings?.pricing || {}) as any,
        subscription: (data.subscription || {}) as any,
      },
    });
  }

  // 12. AuditLogs
  for (const log of data.auditLogs || []) {
    const safeSalonId = log.salonId && validSalonIds.has(log.salonId) ? log.salonId : null;
    await prisma.auditLog.upsert({
      where: { id: log.id },
      update: {},
      create: {
        id: log.id,
        timestamp: log.timestamp,
        userId: log.userId,
        salonId: safeSalonId,
        action: log.action,
        targetId: log.targetId || null,
        ip: log.ip || null,
        details: log.details || null,
      },
    });
  }

  console.log('[Seed JSON -> Postgres] Importação idempotente concluída com sucesso!');
}

seedFromJson()
  .catch((err) => {
    console.error('[Seed JSON -> Postgres] Erro durante importação:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
