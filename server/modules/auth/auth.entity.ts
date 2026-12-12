import bcrypt from 'bcryptjs';
import { UserAccount } from '../../../src/types';

export class UserAccountEntity {
  public readonly id: string;
  public name: string;
  public email: string;
  public password?: string;
  public role: 'SUPER_ADMIN' | 'ADMIN' | 'ASSINANTE' | 'PROFISSIONAL';
  public avatarUrl?: string;
  public phone?: string;
  public professionalId?: string;
  public salonId?: string;
  public readonly createdAt: string;

  constructor(props: UserAccount) {
    this.id = props.id || `usr_${Date.now()}`;
    this.name = props.name.trim();
    this.email = props.email.toLowerCase().trim();
    this.password = props.password;
    this.role = props.role || 'ASSINANTE';
    this.avatarUrl = props.avatarUrl;
    this.phone = props.phone?.trim();
    this.professionalId = props.professionalId;
    this.salonId = props.salonId;
    this.createdAt = props.createdAt || new Date().toISOString();
  }

  public async verifyPassword(plainPassword: string): Promise<boolean> {
    if (!this.password) return false;
    // Support standard bcrypt hashes as well as direct comparison fallback
    if (this.password.startsWith('$2a$') || this.password.startsWith('$2b$')) {
      return bcrypt.compare(plainPassword, this.password);
    }
    return this.password === plainPassword;
  }

  public toSafeJSON(): Omit<UserAccount, 'password'> {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
      avatarUrl: this.avatarUrl,
      phone: this.phone,
      professionalId: this.professionalId,
      salonId: this.salonId,
      createdAt: this.createdAt,
    };
  }

  public toDatabaseRecord(): UserAccount {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      password: this.password,
      role: this.role,
      avatarUrl: this.avatarUrl,
      phone: this.phone,
      professionalId: this.professionalId,
      salonId: this.salonId,
      createdAt: this.createdAt,
    };
  }
}
