import { ServiceItem } from '../../../src/types';
import { ServicesRepository, servicesRepository } from './services.repository';

export class ServicesService {
  constructor(private repository: ServicesRepository = servicesRepository) {}

  public listAll(): ServiceItem[] {
    return this.repository.findAll();
  }

  public getById(id: string): ServiceItem {
    const srv = this.repository.findById(id);
    if (!srv) {
      throw new Error(`Serviço com ID '${id}' não encontrado.`);
    }
    return srv;
  }

  public createOrUpdate(data: Partial<ServiceItem>): ServiceItem {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('O nome do serviço é obrigatório.');
    }
    if (typeof data.price !== 'number' || data.price < 0) {
      throw new Error('O valor do serviço deve ser um número positivo.');
    }

    const service: ServiceItem = {
      id: data.id || `srv_${Date.now()}`,
      salonId: data.salonId,
      name: data.name.trim(),
      description: data.description?.trim() || '',
      durationMinutes: Number(data.durationMinutes) || 45,
      price: Number(data.price),
      category: data.category?.trim() || 'Geral',
      isActive: data.isActive !== undefined ? data.isActive : true,
    };

    return this.repository.save(service);
  }

  public delete(id: string): void {
    const exists = this.repository.findById(id);
    if (!exists) {
      throw new Error(`Serviço com ID '${id}' não encontrado.`);
    }
    this.repository.delete(id);
  }
}

export const servicesService = new ServicesService();
