import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { UserProfile, BusinessHour, ScheduleBlock, SubscriptionDetails } from '../../../src/types';

export class PrismaSalonsRepository {
  public async upsertSalon(salon: UserProfile): Promise<void> {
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
        whatsappLastConnectedAt: salon.whatsappLastConnectedAt ? new Date(salon.whatsappLastConnectedAt) : null,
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
        whatsappLastConnectedAt: salon.whatsappLastConnectedAt ? new Date(salon.whatsappLastConnectedAt) : null,
        whatsappAutomations: (salon.whatsappAutomations as any) || undefined,
      },
    });
  }

  public async upsertScheduleBlock(block: ScheduleBlock): Promise<void> {
    await prisma.scheduleBlock.upsert({
      where: { id: block.id },
      update: {
        salonId: block.salonId || null,
        professionalId: block.professionalId || null,
        title: block.title,
        date: block.date,
        startTime: block.startTime,
        endTime: block.endTime,
        isAllDay: block.isAllDay,
        notes: block.notes || null,
      },
      create: {
        id: block.id,
        salonId: block.salonId || null,
        professionalId: block.professionalId || null,
        title: block.title,
        date: block.date,
        startTime: block.startTime,
        endTime: block.endTime,
        isAllDay: block.isAllDay,
        notes: block.notes || null,
      },
    });
  }

  public async deleteScheduleBlock(id: string): Promise<void> {
    await prisma.scheduleBlock.deleteMany({ where: { id } });
  }
}

export const prismaSalonsRepository = new PrismaSalonsRepository();

export class SalonsRepository {
  public findSalons(): UserProfile[] {
    return db.getSalons();
  }

  public findSalonById(id: string): UserProfile | null {
    return db.getSalons().find((s) => s.id === id) || null;
  }

  public saveSalon(salon: UserProfile): UserProfile {
    const saved = db.saveSalon(salon);
    prismaSalonsRepository.upsertSalon(saved).catch(() => {});
    return saved;
  }

  public getBusinessHours(): BusinessHour[] {
    return db.getBusinessHours();
  }

  public setBusinessHours(hours: BusinessHour[]): BusinessHour[] {
    return db.setBusinessHours(hours);
  }

  public getScheduleBlocks(): ScheduleBlock[] {
    return db.getScheduleBlocks();
  }

  public saveScheduleBlock(block: ScheduleBlock): ScheduleBlock {
    const saved = db.saveScheduleBlock(block);
    prismaSalonsRepository.upsertScheduleBlock(saved).catch(() => {});
    return saved;
  }

  public deleteScheduleBlock(id: string): boolean {
    db.deleteScheduleBlock(id);
    prismaSalonsRepository.deleteScheduleBlock(id).catch(() => {});
    return true;
  }

  public getSubscription(): SubscriptionDetails {
    return db.getSubscription();
  }

  public saveSubscription(sub: SubscriptionDetails): SubscriptionDetails {
    return db.saveSubscription(sub);
  }
}

export const salonsRepository = new SalonsRepository();
