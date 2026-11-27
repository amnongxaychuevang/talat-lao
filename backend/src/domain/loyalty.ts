// Loyalty points: earned on delivered, paid bills; spent as a discount at checkout.
// The ledger (one row per change) is the truth; the balance is its sum.

export interface LoyaltyRules {
  enabled: boolean;
  /** Earning: 1 point for every this many kip of goods paid for (after discounts). */
  kipPerPoint: number;
  /** Spending: what one point takes off, in kip. */
  pointValue: number;
  /** Spending: points may cover at most this share of the goods (after a coupon). */
  maxRedeemPercent: number;
}

export type LoyaltyReason = 'earn' | 'redeem' | 'redeem_refund' | 'earn_revoke' | 'adjust';

/** Points a bill earns: whole points for the goods actually paid for (goods − discount, never shipping). */
export const pointsEarned = (goodsPaid: number, rules: Pick<LoyaltyRules, 'kipPerPoint'>) =>
  rules.kipPerPoint > 0 ? Math.max(0, Math.floor(goodsPaid / rules.kipPerPoint)) : 0;

/**
 * Points used on a bill and what they take off: no more than asked, than the balance, or than the
 * allowed share of the goods; only whole points.
 */
export function redeemPoints(requested: number, balance: number, goodsAfterCoupon: number, rules: LoyaltyRules) {
  if (!rules.enabled || rules.pointValue <= 0 || requested <= 0 || balance <= 0) return { points: 0, discount: 0 };
  const cap = Math.floor((goodsAfterCoupon * Math.min(100, Math.max(0, rules.maxRedeemPercent))) / 100 / rules.pointValue);
  const points = Math.max(0, Math.min(Math.floor(requested), Math.floor(balance), cap));
  return { points, discount: points * rules.pointValue };
}

export interface LedgerFacts {
  customerId: number | null;
  status: string;
  paidAt?: unknown;
  subtotal: number;
  discount: number;
  pointsUsed: number;
}

/**
 * What the ledger still needs for this bill (empty = nothing to do), given the reasons already
 * written for it. Delivered and paid → earn once. Cancelled → give back used points, take back earned ones.
 */
export function ledgerChanges(order: LedgerFacts, written: { reason: LoyaltyReason; points: number }[], rules: LoyaltyRules) {
  const out: { reason: LoyaltyReason; points: number }[] = [];
  if (!order.customerId) return out;
  const has = (r: LoyaltyReason) => written.some((w) => w.reason === r);
  const earned = written.filter((w) => w.reason === 'earn').reduce((t, w) => t + w.points, 0);

  if (order.status === 'cancelled') {
    if (order.pointsUsed > 0 && has('redeem') && !has('redeem_refund')) out.push({ reason: 'redeem_refund', points: order.pointsUsed });
    if (earned > 0 && !has('earn_revoke')) out.push({ reason: 'earn_revoke', points: -earned });
    return out;
  }
  if (rules.enabled && order.status === 'shipped' && order.paidAt && !has('earn')) {
    const points = pointsEarned(order.subtotal - order.discount, rules);
    if (points > 0) out.push({ reason: 'earn', points });
  }
  return out;
}
