import { Professional } from '../../../src/types';
import { ProfessionalsRepository, professionalsRepository } from './professionals.repository';

export class ProfessionalsService {
  constructor(private repository: ProfessionalsRepository = professionalsRepository) {}

  public listAll(): Professional[] {
    return this.repository.findAll();
  }

  public getById(id: string): Professional {
    const prof = this.repository.findById(id);
    if (!prof) {
      throw new Error(`Profissional com ID '${id}' não encontrado.`);
    }
    return prof;
  }

  public createOrUpdate(data: Partial<Professional>): Professional {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('O nome do profissional é obrigatório.');
    }

    const existing = data.id ? this.repository.findById(data.id) : null;
    const professional: Professional = {
      id: data.id || `prof_${Date.now()}`,
      salonId: data.salonId ?? existing?.salonId,
      name: data.name.trim(),
      role: data.role?.trim() || 'Especialista',
      phone: data.phone || '',
      email: data.email || '',
      avatarUrl: data.avatarUrl || '',
      bio: data.bio || '',
      services: data.services && data.services.length > 0 ? data.services : ['*'],
      isActive: data.isActive !== undefined ? data.isActive : true,
      color: data.color || '#10b981',
      serviceCommissionRate:
        data.serviceCommissionRate !== undefined
          ? Number(data.serviceCommissionRate)
          : existing?.serviceCommissionRate ?? 40,
      productCommissionRate:
        data.productCommissionRate !== undefined
          ? Number(data.productCommissionRate)
          : existing?.productCommissionRate ?? 15,
    };

    return this.repository.save(professional);
  }

  public updateCommissionRules(
    id: string,
    rules: { serviceCommissionRate: number; productCommissionRate: number }
  ): Professional {
    const existing = this.getById(id);
    const updated: Professional = {
      ...existing,
      serviceCommissionRate: Number(rules.serviceCommissionRate) || 0,
      productCommissionRate: Number(rules.productCommissionRate) || 0,
    };
    return this.repository.save(updated);
  }

  public delete(id: string): void {
    const exists = this.repository.findById(id);
    if (!exists) {
      throw new Error(`Profissional com ID '${id}' não encontrado.`);
    }
    this.repository.delete(id);
  }
}

export const professionalsService = new ProfessionalsService();
