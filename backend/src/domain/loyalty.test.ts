import { describe, it, expect } from 'vitest';
import { ledgerChanges, pointsEarned, redeemPoints, type LoyaltyRules } from './loyalty';

const rules: LoyaltyRules = { enabled: true, kipPerPoint: 10000, pointValue: 100, maxRedeemPercent: 50 };

describe('loyalty points', () => {
  it('earns whole points on the goods paid for', () => {
    expect(pointsEarned(259000, rules)).toBe(25);
    expect(pointsEarned(9999, rules)).toBe(0);
    expect(pointsEarned(50000, { kipPerPoint: 0 })).toBe(0);
  });

  it('spends no more than asked, held, or the allowed share', () => {
    expect(redeemPoints(300, 1000, 100000, rules)).toEqual({ points: 300, discount: 30000 });
    expect(redeemPoints(300, 120, 100000, rules)).toEqual({ points: 120, discount: 12000 });
    expect(redeemPoints(1000, 1000, 100000, rules)).toEqual({ points: 500, discount: 50000 }); // 50% of 100,000
    expect(redeemPoints(100, 100, 100000, { ...rules, enabled: false })).toEqual({ points: 0, discount: 0 });
  });

  it('earns once when delivered and paid; a cancel gives used points back and takes earned ones', () => {
    const order = { customerId: 7, status: 'shipped', paidAt: new Date(), subtotal: 300000, discount: 50000, pointsUsed: 0 };
    expect(ledgerChanges(order, [], rules)).toEqual([{ reason: 'earn', points: 25 }]);
    expect(ledgerChanges(order, [{ reason: 'earn', points: 25 }], rules)).toEqual([]);
    expect(ledgerChanges({ ...order, paidAt: null }, [], rules)).toEqual([]); // COD not collected yet
    expect(ledgerChanges({ ...order, customerId: null }, [], rules)).toEqual([]);

    const cancelled = { ...order, status: 'cancelled', pointsUsed: 200 };
    expect(ledgerChanges(cancelled, [{ reason: 'redeem', points: -200 }, { reason: 'earn', points: 25 }], rules))
      .toEqual([{ reason: 'redeem_refund', points: 200 }, { reason: 'earn_revoke', points: -25 }]);
    expect(ledgerChanges(cancelled, [{ reason: 'redeem', points: -200 }, { reason: 'redeem_refund', points: 200 }], rules)).toEqual([]);
  });
});
