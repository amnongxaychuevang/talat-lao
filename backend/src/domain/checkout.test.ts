import { describe, expect, it } from 'vitest';
import { splitByShop, totalsByCategory } from './checkout';

describe('splitByShop', () => {
  const shopOf = new Map([[1, 10], [2, 20], [3, 10]]);

  it('makes one group per shop, shops in cart order, lines kept in order', () => {
    const groups = splitByShop([{ productId: 2 }, { productId: 1 }, { productId: 3 }], shopOf);
    expect(groups).toEqual([
      { shopId: 20, lines: [{ productId: 2 }] },
      { shopId: 10, lines: [{ productId: 1 }, { productId: 3 }] },
    ]);
  });

  it('keeps a one-shop cart as a single group', () => {
    expect(splitByShop([{ productId: 1 }, { productId: 3 }], shopOf)).toHaveLength(1);
  });

  it('refuses a product with no shop', () => {
    expect(() => splitByShop([{ productId: 99 }], shopOf)).toThrow();
  });
});

describe('totalsByCategory', () => {
  it('adds the goods of each category', () => {
    const categoryOf = new Map<number, number | null>([[1, 5], [2, 5], [3, null]]);
    const totals = totalsByCategory(
      [{ productId: 1, unitPrice: 100, qty: 2 }, { productId: 2, unitPrice: 50, qty: 1 }, { productId: 3, unitPrice: 10, qty: 3 }],
      categoryOf,
    );
    expect(totals.get(5)).toBe(250);
    expect(totals.get(null)).toBe(30);
  });
});
