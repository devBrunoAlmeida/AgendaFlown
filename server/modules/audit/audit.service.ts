import { AuditActionType, AuditLog } from '../../../src/types';
import { db } from '../../db';
import { prisma } from '../../lib/prisma';

export interface RecordAuditParams {
  userId: string;
  salonId?: string;
  action: AuditActionType;
  targetId?: string;
  ip?: string;
  details?: string;
}

export class PrismaAuditRepository {
  public async create(log: AuditLog): Promise<void> {
    await prisma.auditLog.create({
      data: {
        id: log.id,
        timestamp: log.timestamp,
        userId: log.userId,
        salonId: log.salonId || null,
        action: log.action,
        targetId: log.targetId || null,
        ip: log.ip || null,
        details: log.details || null,
      },
    });
  }
}

export const prismaAuditRepository = new PrismaAuditRepository();

export class AuditService {
  public record(params: RecordAuditParams): AuditLog {
    const log = db.createAuditLog({
      userId: params.userId || 'anonymous',
      salonId: params.salonId,
      action: params.action,
      targetId: params.targetId,
      ip: params.ip || '127.0.0.1',
      details: params.details,
    });
    prismaAuditRepository.create(log).catch(() => {});
    return log;
  }

  public list(salonId?: string): AuditLog[] {
    return db.getAuditLogs(salonId);
  }
}

export const auditService = new AuditService();
