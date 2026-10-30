export interface PaymentSetting {
  bankName: string | null;
  accountName: string | null;
  accountNo: string | null;
  promptPayId: string | null;
  qrImageUrl: string | null;
  instructions: string | null;
  /** The shop's WhatsApp number (forgot password, contact). */
  shopPhone: string | null;
  /** Unpaid online bills are cancelled this many hours after ordering; 0 = never. */
  unpaidCancelHours: number;
  updatedAt: string | null;
}

export type PaymentSettingInput = Partial<Omit<PaymentSetting, 'qrImageUrl' | 'updatedAt'>>;

/** True when there is anything to tell a customer about where to pay. */
export const hasPaymentDetails = (p: PaymentSetting | null) =>
  !!p && !!(p.accountNo || p.promptPayId || p.qrImageUrl);
