import { describe, it, expect } from 'vitest';
import { groupKey, groupProducts, priceRange } from './productGroups';

describe('groupProducts', () => {
  const shirts = [
    { sku: 'W-M', name: 'T-shirt', categoryId: 1 },
    { sku: 'CAP', name: 'Cap', categoryId: 2 },
    { sku: 'W-L', name: 't-shirt ', categoryId: 1 },
    { sku: 'B-M', name: 'T-shirt', categoryId: 1 },
  ];

  it('puts the same name in the same category on one card, in first-seen order', () => {
    const groups = groupProducts(shirts);
    expect(groups.map((g) => g.items.map((i) => i.sku))).toEqual([['W-M', 'W-L', 'B-M'], ['CAP']]);
  });

  it('keeps the same name in another category apart', () => {
    expect(groupKey({ name: 'T-shirt', categoryId: 1 })).not.toBe(groupKey({ name: 'T-shirt', categoryId: 3 }));
    expect(groupKey({ name: 'T-shirt', categoryId: null })).toBe('0|t-shirt');
  });

  it('gives the price range of the variants', () => {
    expect(priceRange([219, 199, 199])).toEqual({ min: 199, max: 219 });
  });
});
