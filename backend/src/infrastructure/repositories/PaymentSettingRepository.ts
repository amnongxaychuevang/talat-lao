import prisma from '../database/PrismaClient';
import { DEFAULT_UNPAID_CANCEL_HOURS } from '../../domain/orderRules';

export interface PaymentSettingInput {
  bankName?: string | null;
  accountName?: string | null;
  accountNo?: string | null;
  qrImageUrl?: string | null;
  instructions?: string | null;
  shopPhone?: string | null;
  unpaidCancelHours?: number;
}

const SETTING_ID = 1;

const emptySetting = (id: number) => ({
  id, bankName: null, accountName: null, accountNo: null, qrImageUrl: null, instructions: null,
  shopPhone: null, unpaidCancelHours: DEFAULT_UNPAID_CANCEL_HOURS, updatedAt: null,
});

// Each shop has its own payment details (id = shopId); row 1 also holds the platform-wide settings
// (unpaid-cancel hours, contact number). Customers pay each shop directly, so a shop's details never
// fall back to another shop's account: an empty shop shows no account at all.
class PaymentSettingRepository {
  async get(shopId = SETTING_ID) {
    const row = await prisma.paymentSetting.findUnique({ where: { id: shopId } });
    return row ?? emptySetting(shopId);
  }

  save(data: PaymentSettingInput, shopId = SETTING_ID) {
    return prisma.paymentSetting.upsert({ where: { id: shopId }, update: data, create: { id: shopId, ...data } });
  }
}

export default new PaymentSettingRepository();
