import { db } from '../../db';
import { prisma } from '../../lib/prisma';
import { UserAccount } from '../../../src/types';
import { UserAccountEntity } from './auth.entity';

export class PrismaAuthRepository {
  public async upsertAccount(account: UserAccount): Promise<void> {
    await prisma.userAccount.upsert({
      where: { email: account.email.toLowerCase().trim() },
      update: {
        name: account.name,
        password: account.password || '123',
        role: account.role,
        avatarUrl: account.avatarUrl || null,
        phone: account.phone || null,
        professionalId: account.professionalId || null,
        salonId: account.salonId || null,
      },
      create: {
        id: account.id,
        name: account.name,
        email: account.email.toLowerCase().trim(),
        password: account.password || '123',
        role: account.role,
        avatarUrl: account.avatarUrl || null,
        phone: account.phone || null,
        professionalId: account.professionalId || null,
        salonId: account.salonId || null,
        createdAt: account.createdAt || new Date().toISOString(),
      },
    });
  }
}

export const prismaAuthRepository = new PrismaAuthRepository();

export class AuthRepository {
  public findAll(): UserAccountEntity[] {
    return db.getAccounts().map((a) => new UserAccountEntity(a));
  }

  public findById(id: string): UserAccountEntity | null {
    const raw = db.findAccountById(id);
    return raw ? new UserAccountEntity(raw) : null;
  }

  public findByEmail(email: string): UserAccountEntity | null {
    const raw = db.findAccountByEmail(email);
    return raw ? new UserAccountEntity(raw) : null;
  }

  public create(account: UserAccount): UserAccountEntity {
    const created = db.createAccount(account);
    prismaAuthRepository.upsertAccount(created).catch(() => {});
    return new UserAccountEntity(created);
  }

  public update(id: string, updates: Partial<UserAccount>): UserAccountEntity | null {
    const updated = db.updateAccount(id, updates);
    if (updated) {
      prismaAuthRepository.upsertAccount(updated).catch(() => {});
    }
    return updated ? new UserAccountEntity(updated) : null;
  }
}

export const authRepository = new AuthRepository();
