// Loyalty points (rules on the server: domain/loyalty.ts).
export interface LoyaltyRules {
  enabled: boolean;
  /** 1 point for every this many kip of goods paid for. */
  kipPerPoint: number;
  /** What one point takes off, in kip. */
  pointValue: number;
  /** Points cover at most this share of the goods. */
  maxRedeemPercent: number;
}

export type LoyaltyReason = 'earn' | 'redeem' | 'redeem_refund' | 'earn_revoke' | 'adjust';

export interface LoyaltyEntry {
  entryId: number;
  points: number;
  reason: LoyaltyReason;
  note: string | null;
  createdAt: string;
  orderId: number | null;
  orderNo: string | null;
}

export interface LoyaltyAccount {
  balance: number;
  entries: LoyaltyEntry[];
  total: number;
  page: number;
  limit: number;
}

/** Same rule as the server: whole points, at most the balance and the allowed share of the goods. */
export function redeemPoints(balance: number, goodsAfterCoupon: number, rules: LoyaltyRules) {
  if (!rules.enabled || rules.pointValue <= 0 || balance <= 0) return { points: 0, discount: 0 };
  const cap = Math.floor((goodsAfterCoupon * Math.min(100, Math.max(0, rules.maxRedeemPercent))) / 100 / rules.pointValue);
  const points = Math.max(0, Math.min(Math.floor(balance), cap));
  return { points, discount: points * rules.pointValue };
}
