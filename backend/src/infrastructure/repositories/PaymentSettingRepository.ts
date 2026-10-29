import prisma from '../database/PrismaClient';

export interface PaymentSettingInput {
  bankName?: string | null;
  accountName?: string | null;
  accountNo?: string | null;
  promptPayId?: string | null;
  qrImageUrl?: string | null;
  instructions?: string | null;
}

const SETTING_ID = 1;

// The shop's one set of payment details (bank account, PromptPay, QR picture).
class PaymentSettingRepository {
  async get() {
    return (await prisma.paymentSetting.findUnique({ where: { id: SETTING_ID } }))
      ?? { id: SETTING_ID, bankName: null, accountName: null, accountNo: null, promptPayId: null, qrImageUrl: null, instructions: null, updatedAt: null };
  }

  save(data: PaymentSettingInput) {
    return prisma.paymentSetting.upsert({ where: { id: SETTING_ID }, update: data, create: { id: SETTING_ID, ...data } });
  }
}

export default new PaymentSettingRepository();
