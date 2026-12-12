import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { Professional } from '../../../src/types';

export class PrismaProfessionalsRepository {
  public async upsertProfessional(prof: Professional): Promise<void> {
    await prisma.professional.upsert({
      where: { id: prof.id },
      update: {
        salonId: prof.salonId || null,
        name: prof.name,
        role: prof.role,
        phone: prof.phone || null,
        email: prof.email || null,
        avatarUrl: prof.avatarUrl || null,
        bio: prof.bio || null,
        services: prof.services || ['*'],
        isActive: prof.isActive,
        color: prof.color,
        serviceCommissionRate: prof.serviceCommissionRate ?? 0,
        productCommissionRate: prof.productCommissionRate ?? 0,
      },
      create: {
        id: prof.id,
        salonId: prof.salonId || null,
        name: prof.name,
        role: prof.role,
        phone: prof.phone || null,
        email: prof.email || null,
        avatarUrl: prof.avatarUrl || null,
        bio: prof.bio || null,
        services: prof.services || ['*'],
        isActive: prof.isActive,
        color: prof.color,
        serviceCommissionRate: prof.serviceCommissionRate ?? 0,
        productCommissionRate: prof.productCommissionRate ?? 0,
      },
    });
  }

  public async deleteProfessional(id: string): Promise<void> {
    await prisma.professional.deleteMany({ where: { id } });
  }
}

export const prismaProfessionalsRepository = new PrismaProfessionalsRepository();

export class ProfessionalsRepository {
  public findAll(): Professional[] {
    return db.getProfessionals();
  }

  public findById(id: string): Professional | null {
    return db.getProfessionals().find((p) => p.id === id) || null;
  }

  public save(professional: Professional): Professional {
    const saved = db.saveProfessional(professional);
    prismaProfessionalsRepository.upsertProfessional(saved).catch(() => {});
    return saved;
  }

  public delete(id: string): boolean {
    db.deleteProfessional(id);
    prismaProfessionalsRepository.deleteProfessional(id).catch(() => {});
    return true;
  }
}

export const professionalsRepository = new ProfessionalsRepository();
