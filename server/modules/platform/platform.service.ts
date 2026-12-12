import { db } from '../../db';
import {
  PlatformSettings,
  DiscountVoucher,
  SubscriptionDetails,
} from '../../../src/types';
import {
  UpdatePlatformSettingsDTO,
  CreateVoucherDTO,
  UpdateVoucherDTO,
} from './platform.dto';

export class PlatformService {
  public getSettings(): PlatformSettings {
    return db.getPlatformSettings();
  }

  public updateSettings(dto: UpdatePlatformSettingsDTO): PlatformSettings {
    const current = db.getPlatformSettings();
    const updated = db.updatePlatformSettings({
      ...dto,
      pricing: dto.pricing
        ? {
            ...current.pricing,
            ...dto.pricing,
          }
        : current.pricing,
    });
    return updated;
  }

  public listVouchers(): DiscountVoucher[] {
    return db.getVouchers();
  }

  public createVoucher(dto: CreateVoucherDTO): DiscountVoucher {
    const existing = db.findVoucherByCode(dto.code);
    if (existing) {
      throw new Error(`O cupom "${dto.code}" já existe no sistema.`);
    }

    const voucher: DiscountVoucher = {
      id: `vch_${Date.now()}`,
      code: dto.code.trim().toUpperCase(),
      description: dto.description,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      maxUses: dto.maxUses,
      usedCount: 0,
      validUntil: dto.validUntil,
      isActive: dto.isActive !== undefined ? dto.isActive : true,
      createdAt: new Date().toISOString(),
    };

    return db.createVoucher(voucher);
  }

  public updateVoucher(id: string, dto: UpdateVoucherDTO): DiscountVoucher {
    const updated = db.updateVoucher(id, dto);
    if (!updated) {
      throw new Error('Cupom não encontrado.');
    }
    return updated;
  }

  public deleteVoucher(id: string): boolean {
    const ok = db.deleteVoucher(id);
    if (!ok) {
      throw new Error('Cupom não encontrado para exclusão.');
    }
    return true;
  }

  public validateAndApplyVoucher(code: string, currentTotal: number) {
    const cleanCode = code.trim().toUpperCase();
    const voucher = db.findVoucherByCode(cleanCode);

    if (!voucher) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `Cupom "${cleanCode}" inválido ou não encontrado.`,
      };
    }

    if (!voucher.isActive) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `O cupom "${cleanCode}" está desativado no momento.`,
      };
    }

    if (voucher.maxUses !== undefined && voucher.usedCount >= voucher.maxUses) {
      return {
        valid: false,
        discountAmount: 0,
        finalTotal: currentTotal,
        message: `O cupom "${cleanCode}" já atingiu o limite máximo de utilizações (${voucher.maxUses}).`,
      };
    }

    if (voucher.validUntil) {
      const todayYMD = new Date().toISOString().slice(0, 10);
      if (voucher.validUntil < todayYMD) {
        return {
          valid: false,
          discountAmount: 0,
          finalTotal: currentTotal,
          message: `O cupom "${cleanCode}" expirou em ${voucher.validUntil}.`,
        };
      }
    }

    let discountAmount = 0;
    if (voucher.discountType === 'PERCENTAGE') {
      discountAmount = Number(((currentTotal * voucher.discountValue) / 100).toFixed(2));
    } else {
      discountAmount = Number(voucher.discountValue.toFixed(2));
    }

    discountAmount = Math.min(discountAmount, currentTotal);
    const finalTotal = Math.max(0, Number((currentTotal - discountAmount).toFixed(2)));

    // Increment usage
    db.updateVoucher(voucher.id, { usedCount: voucher.usedCount + 1 });

    return {
      valid: true,
      discountAmount,
      finalTotal,
      message: `Cupom "${voucher.code}" aplicado! Desconto de R$ ${discountAmount.toFixed(2)}.`,
      voucher,
    };
  }

  public listSubscribers() {
    const salons = db.getSalons();
    const accounts = db.getAccounts();
    const professionals = db.getProfessionals();
    const currentSub = db.getSubscription();
    const settings = db.getPlatformSettings();

    return salons.map((salon) => {
      const owner = accounts.find((a) => a.id === salon.ownerUserId || a.email === salon.email);
      const salonProfs = professionals.filter((p) => p.salonId === salon.id);

      return {
        salonId: salon.id,
        businessName: salon.businessName,
        businessType: salon.businessType,
        city: salon.city,
        ownerName: owner?.name || salon.name,
        ownerEmail: owner?.email || salon.email || 'Não informado',
        ownerPhone: owner?.phone || salon.phone,
        ownerRole: owner?.role || 'ASSINANTE',
        professionalsCount: Math.max(1, salonProfs.length),
        status: currentSub.status,
        trialEndsAt: currentSub.trialEndsAt,
        renewsAt: currentSub.renewsAt,
        monthlyAmount: db.calculateSubscriptionCost(1, Math.max(1, salonProfs.length), settings.pricing).totalMonthly,
      };
    });
  }

  public extendTrial(salonId: string, days: number): SubscriptionDetails {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const sub = db.getSubscription();
    const updated = db.updateSubscription({
      status: 'TESTE_GRATIS',
      trialEndsAt: targetDate.toISOString().slice(0, 10),
    });

    return updated;
  }
}

export const platformService = new PlatformService();
