import { describe, it, expect } from 'vitest';
import { unitPriceFor, assertValidTiers } from './pricing';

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
