import { describe, it, expect } from 'vitest';
import { unitPriceFor, assertValidTiers, activePromoPrice, assertValidPromotion, percentOff, memberPrice } from './pricing';

describe('unitPriceFor', () => {
  const steps = [{ minQty: 10, price: 80 }, { minQty: 1, price: 90 }, { minQty: 100, price: 70 }];

  it('uses the shop front price when the customer has no price list', () => {
    expect(unitPriceFor(100, [], 5)).toBe(100);
    expect(unitPriceFor(100, undefined, 5)).toBe(100);
  });

  it('picks the highest step reached, whatever order the steps are stored in', () => {
    expect(unitPriceFor(100, steps, 1)).toBe(90);
    expect(unitPriceFor(100, steps, 9)).toBe(90);
    expect(unitPriceFor(100, steps, 10)).toBe(80);
    expect(unitPriceFor(100, steps, 150)).toBe(70);
  });

  it('keeps the shop price below the first step', () => {
    expect(unitPriceFor(100, [{ minQty: 10, price: 80 }], 3)).toBe(100);
  });
});

describe('assertValidTiers', () => {
  it('rejects duplicate quantities and bad numbers', () => {
    expect(() => assertValidTiers([{ minQty: 5, price: 1 }, { minQty: 5, price: 2 }])).toThrow();
    expect(() => assertValidTiers([{ minQty: 0, price: 1 }])).toThrow();
    expect(() => assertValidTiers([{ minQty: 1, price: -1 }])).toThrow();
    expect(() => assertValidTiers([{ minQty: 1, price: 0 }, { minQty: 10, price: 5 }])).not.toThrow();
  });
});

describe('promotions', () => {
  const day = (d: number) => new Date(Date.UTC(2026, 10, d));
  const promo = { promoPrice: 80, promoStartsAt: day(1), promoEndsAt: day(10) };

  it('runs from its start up to (not including) its end; no start means from now', () => {
    expect(activePromoPrice(promo, day(0))).toBeNull();
    expect(activePromoPrice(promo, day(1))).toBe(80);
    expect(activePromoPrice(promo, day(9))).toBe(80);
    expect(activePromoPrice(promo, day(10))).toBeNull();
    expect(activePromoPrice({ ...promo, promoStartsAt: null }, day(0))).toBe(80);
    expect(activePromoPrice({ promoPrice: null, promoStartsAt: null, promoEndsAt: null }, day(5))).toBeNull();
  });

  it('takes the cheaper of the promotion and the customer step price, never both', () => {
    const steps = [{ minQty: 10, price: 70 }];
    expect(unitPriceFor(100, [], 1, 80)).toBe(80);
    expect(unitPriceFor(100, steps, 12, 80)).toBe(70);
    expect(unitPriceFor(100, steps, 5, 80)).toBe(80);
    expect(unitPriceFor(100, steps, 5, null)).toBe(100);
  });

  it('refuses a promotion that is not cheaper or has no sensible end', () => {
    expect(() => assertValidPromotion(100, promo)).not.toThrow();
    expect(() => assertValidPromotion(100, { promoPrice: null, promoStartsAt: null, promoEndsAt: null })).not.toThrow();
    expect(() => assertValidPromotion(80, promo)).toThrow('lower than the shop price');
    expect(() => assertValidPromotion(100, { ...promo, promoEndsAt: null })).toThrow('end date');
    expect(() => assertValidPromotion(100, { ...promo, promoEndsAt: day(1) })).toThrow('end after it starts');
  });
});

describe('percentOff', () => {
  it('rounds to whole percent and is 0 when not cheaper', () => {
    expect(percentOff(169000, 135000)).toBe(20);
    expect(percentOff(100, 100)).toBe(0);
    expect(percentOff(0, 0)).toBe(0);
  });
});

describe('regular customer percent', () => {
  it('takes percent off the shop price', () => {
    expect(memberPrice(169000, 5)).toBe(160550);
    expect(unitPriceFor(100, [], 1, null, 10)).toBe(90);
    expect(unitPriceFor(100, [], 1, null, null)).toBe(100);
  });

  it('never stacks: the lowest of step price, promotion and percent wins', () => {
    const steps = [{ minQty: 10, price: 85 }];
    expect(unitPriceFor(100, steps, 1, 95, 10)).toBe(90); // percent best
    expect(unitPriceFor(100, steps, 12, 95, 10)).toBe(85); // step best
    expect(unitPriceFor(100, steps, 1, 80, 10)).toBe(80); // promotion best
  });
});
