import { describe, it, expect } from 'vitest';
import { assertValidCoupon, couponDiscount, generateCouponCode, GENERATED_CODE_LENGTH, normalizeCode } from './coupons';

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
const base = {
  type: 'percent' as const, value: 10, maxDiscount: null, minSubtotal: 0,
  startsAt: day(1), endsAt: day(10), maxUses: null, usedCount: 0, isActive: true,
};

describe('couponDiscount', () => {
  it('takes a percent of the goods, capped by maxDiscount', () => {
    expect(couponDiscount(base, 500000, day(5))).toEqual({ ok: true, discount: 50000 });
    expect(couponDiscount({ ...base, maxDiscount: 30000 }, 500000, day(5))).toEqual({ ok: true, discount: 30000 });
  });

  it('takes a fixed amount, never more than the goods', () => {
    expect(couponDiscount({ ...base, type: 'amount', value: 20000 }, 150000, day(5))).toEqual({ ok: true, discount: 20000 });
    expect(couponDiscount({ ...base, type: 'amount', value: 200000 }, 150000, day(5))).toEqual({ ok: true, discount: 150000 });
  });

  it('says why a code cannot be used', () => {
    expect(couponDiscount(null, 1, day(5))).toEqual({ ok: false, reason: 'not_found' });
    expect(couponDiscount({ ...base, isActive: false }, 1, day(5))).toMatchObject({ reason: 'inactive' });
    expect(couponDiscount(base, 1, day(0))).toMatchObject({ reason: 'not_started' });
    expect(couponDiscount(base, 1, day(10))).toMatchObject({ reason: 'expired' });
    expect(couponDiscount({ ...base, maxUses: 3, usedCount: 3 }, 1, day(5))).toMatchObject({ reason: 'used_up' });
    expect(couponDiscount({ ...base, minSubtotal: 300000 }, 299999, day(5))).toEqual({ ok: false, reason: 'below_minimum', minSubtotal: 300000 });
  });

  it('has no date limits when none are set', () => {
    expect(couponDiscount({ ...base, startsAt: null, endsAt: null }, 100, day(99)).ok).toBe(true);
  });
});

describe('coupon codes', () => {
  it('ignores case and spaces', () => {
    expect(normalizeCode(' TalatLao10 ')).toBe('TALATLAO10');
  });

  it('refuses bad coupons', () => {
    expect(() => assertValidCoupon({ code: 'KHAIDEE10', type: 'percent', value: 10 })).not.toThrow();
    expect(() => assertValidCoupon({ code: 'AB', type: 'percent', value: 10 })).toThrow('3-40');
    expect(() => assertValidCoupon({ code: 'OK10', type: 'percent', value: 150 })).toThrow('100');
    expect(() => assertValidCoupon({ code: 'OK10', type: 'amount', value: 0 })).toThrow('more than 0');
    expect(() => assertValidCoupon({ code: 'OK10', type: 'amount', value: 5, startsAt: day(5), endsAt: day(5) })).toThrow('end after');
  });

  it('makes up a valid code with no look-alike characters', () => {
    const code = generateCouponCode((n) => Math.floor(Math.random() * n));
    expect(code).toHaveLength(GENERATED_CODE_LENGTH);
    expect(code).not.toMatch(/[01OI]/);
    expect(() => assertValidCoupon({ code, type: 'percent', value: 10 })).not.toThrow();
    expect(generateCouponCode(() => 0)).toBe('AAAAAAAA');
  });
});

describe('advanced coupon limits', () => {
  const base = { type: 'percent' as const, value: 10, maxDiscount: null, minSubtotal: 0, startsAt: null, endsAt: null, maxUses: null, usedCount: 0, isActive: true };
  it('free shipping takes off the shipping (unknown while previewing)', () => {
    const c = { ...base, type: 'free_shipping' as const, value: 0 };
    expect(couponDiscount(c, { subtotal: 100000, shipping: 25000 })).toEqual({ ok: true, discount: 25000, freeShipping: true });
    expect(couponDiscount(c, 100000)).toEqual({ ok: true, discount: 0, freeShipping: true });
  });
  it('counts only the goods of its category, also for the minimum', () => {
    const c = { ...base, categoryId: 3, minSubtotal: 50000 };
    const byCategory = new Map<number | null, number>([[3, 80000], [4, 200000]]);
    expect(couponDiscount(c, { subtotal: 280000, byCategory })).toEqual({ ok: true, discount: 8000 });
    expect(couponDiscount({ ...c, categoryId: 9 }, { subtotal: 280000, byCategory })).toMatchObject({ ok: false, reason: 'no_eligible_items' });
    expect(couponDiscount({ ...c, minSubtotal: 100000 }, { subtotal: 280000, byCategory })).toMatchObject({ ok: false, reason: 'below_minimum' });
  });
  it('limits uses per buyer and first orders', () => {
    expect(couponDiscount({ ...base, maxUsesPerCustomer: 1 }, { subtotal: 100000, buyerUses: 1 })).toMatchObject({ ok: false, reason: 'per_customer_used' });
    expect(couponDiscount({ ...base, maxUsesPerCustomer: 2 }, { subtotal: 100000, buyerUses: 1 })).toMatchObject({ ok: true });
    expect(couponDiscount({ ...base, firstOrderOnly: true }, { subtotal: 100000, buyerHasOrders: true })).toMatchObject({ ok: false, reason: 'first_order_only' });
    expect(couponDiscount({ ...base, firstOrderOnly: true }, { subtotal: 100000, buyerHasOrders: false })).toMatchObject({ ok: true });
  });
});
