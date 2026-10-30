import prisma from '../database/PrismaClient';
import { DEFAULT_UNPAID_CANCEL_HOURS } from '../../domain/orderRules';

export interface PaymentSettingInput {
  bankName?: string | null;
  accountName?: string | null;
  accountNo?: string | null;
  promptPayId?: string | null;
  qrImageUrl?: string | null;
  instructions?: string | null;
  shopPhone?: string | null;
  unpaidCancelHours?: number;
}

const SETTING_ID = 1;

// The shop's one set of payment details (bank account, PromptPay, QR picture).
class PaymentSettingRepository {
  async get() {
    return (await prisma.paymentSetting.findUnique({ where: { id: SETTING_ID } }))
      ?? {
        id: SETTING_ID, bankName: null, accountName: null, accountNo: null, promptPayId: null, qrImageUrl: null, instructions: null,
        shopPhone: null, unpaidCancelHours: DEFAULT_UNPAID_CANCEL_HOURS, updatedAt: null,
      };
  }

  save(data: PaymentSettingInput) {
    return prisma.paymentSetting.upsert({ where: { id: SETTING_ID }, update: data, create: { id: SETTING_ID, ...data } });
  }
}

export default new PaymentSettingRepository();
