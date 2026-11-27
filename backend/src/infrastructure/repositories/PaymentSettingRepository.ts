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

// Each shop has its own payment details (id = shopId), with fallback to shop #1 when unset.
class PaymentSettingRepository {
  async get(shopId = SETTING_ID, fallbackToDefault = true) {
    const row = await prisma.paymentSetting.findUnique({ where: { id: shopId } });
    if (row && (row.qrImageUrl || row.accountNo || row.bankName || !fallbackToDefault)) return row;
    if (fallbackToDefault && shopId !== SETTING_ID) {
      return (await prisma.paymentSetting.findUnique({ where: { id: SETTING_ID } })) ?? emptySetting(SETTING_ID);
    }
    return row ?? emptySetting(shopId);
  }

  save(data: PaymentSettingInput, shopId = SETTING_ID) {
    return prisma.paymentSetting.upsert({ where: { id: shopId }, update: data, create: { id: shopId, ...data } });
  }
}

export default new PaymentSettingRepository();
