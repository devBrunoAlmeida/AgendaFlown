import { UserProfile, BusinessHour, ScheduleBlock, SubscriptionDetails } from '../../../src/types';
import { SalonsRepository, salonsRepository } from './salons.repository';

export class SalonsService {
  constructor(private repository: SalonsRepository = salonsRepository) {}

  public listSalons(): UserProfile[] {
    return this.repository.findSalons();
  }

  public getSalonById(id: string): UserProfile {
    const salon = this.repository.findSalonById(id);
    if (!salon) {
      throw new Error(`Salão '${id}' não encontrado.`);
    }
    return salon;
  }

  public updateSalon(data: Partial<UserProfile>): UserProfile {
    if (!data.businessName || data.businessName.trim().length === 0) {
      throw new Error('O nome do salão/clínica é obrigatório.');
    }

    const current = (data.id ? this.repository.findSalonById(data.id) : null) || {
      id: data.id || `salon_${Date.now()}`,
      name: 'Proprietário',
      businessName: data.businessName,
      slug: 'meu-salao',
      profession: 'Beleza & Estética',
      phone: '',
      email: '',
      address: '',
      city: '',
      bio: data.bio || '',
      primaryColor: '#10b981',
      secondaryColor: '#0f766e',
      pixKey: '',
    };

    const updated: UserProfile = {
      ...current,
      ...data,
      businessName: data.businessName.trim(),
      bio: data.bio !== undefined ? data.bio : current.bio || '',
    };

    return this.repository.saveSalon(updated);
  }

  public getBusinessHours(): BusinessHour[] {
    return this.repository.getBusinessHours();
  }

  public updateBusinessHours(hours: BusinessHour[]): BusinessHour[] {
    if (!Array.isArray(hours)) {
      throw new Error('Horários de funcionamento inválidos.');
    }
    return this.repository.setBusinessHours(hours);
  }

  public listScheduleBlocks(): ScheduleBlock[] {
    return this.repository.getScheduleBlocks();
  }

  public saveScheduleBlock(data: Partial<ScheduleBlock>): ScheduleBlock {
    if (!data.title || !data.date) {
      throw new Error('Título e data do bloqueio de agenda são obrigatórios.');
    }

    const block: ScheduleBlock = {
      id: data.id || `blk_${Date.now()}`,
      salonId: data.salonId,
      title: data.title.trim(),
      date: data.date,
      startTime: data.startTime || '08:00',
      endTime: data.endTime || '18:00',
      professionalId: data.professionalId,
      isAllDay: data.isAllDay !== undefined ? data.isAllDay : false,
      notes: data.notes?.trim() || '',
    };

    return this.repository.saveScheduleBlock(block);
  }

  public deleteScheduleBlock(id: string): void {
    this.repository.deleteScheduleBlock(id);
  }

  public getSubscription(): SubscriptionDetails {
    return this.repository.getSubscription();
  }

  public updateSubscription(sub: SubscriptionDetails): SubscriptionDetails {
    return this.repository.saveSubscription(sub);
  }
}

export const salonsService = new SalonsService();
