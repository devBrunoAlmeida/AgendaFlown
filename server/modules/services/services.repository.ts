import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { ServiceItem } from '../../../src/types';

export class PrismaServicesRepository {
  public async upsertService(service: ServiceItem): Promise<void> {
    await prisma.service.upsert({
      where: { id: service.id },
      update: {
        salonId: service.salonId || null,
        name: service.name,
        description: service.description || '',
        durationMinutes: service.durationMinutes,
        price: service.price,
        category: service.category,
        isActive: service.isActive,
        color: service.color || null,
      },
      create: {
        id: service.id,
        salonId: service.salonId || null,
        name: service.name,
        description: service.description || '',
        durationMinutes: service.durationMinutes,
        price: service.price,
        category: service.category,
        isActive: service.isActive,
        color: service.color || null,
      },
    });
  }

  public async deleteService(id: string): Promise<void> {
    await prisma.service.deleteMany({ where: { id } });
  }
}

export const prismaServicesRepository = new PrismaServicesRepository();

export class ServicesRepository {
  public findAll(): ServiceItem[] {
    return db.getServices();
  }

  public findById(id: string): ServiceItem | null {
    return db.getServices().find((s) => s.id === id) || null;
  }

  public save(service: ServiceItem): ServiceItem {
    const saved = db.saveService(service);
    prismaServicesRepository.upsertService(saved).catch(() => {});
    return saved;
  }

  public delete(id: string): boolean {
    db.deleteService(id);
    prismaServicesRepository.deleteService(id).catch(() => {});
    return true;
  }
}

export const servicesRepository = new ServicesRepository();
