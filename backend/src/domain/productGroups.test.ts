import { describe, it, expect } from 'vitest';
import { groupKey, groupProducts, priceRange, rankBestSellers } from './productGroups';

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

describe('rankBestSellers', () => {
  const groups = [
    { key: 'shirt', items: [{ productId: 1 }, { productId: 2 }] },
    { key: 'cap', items: [{ productId: 3 }] },
    { key: 'bag', items: [{ productId: 4 }] },
  ];

  it('adds up every variant of a family and ranks best first', () => {
    const ranked = rankBestSellers(groups, new Map([[1, 2], [2, 3], [3, 9]]), 10);
    expect(ranked.map((g) => [g.key, g.soldQty, g.rank])).toEqual([['cap', 9, 1], ['shirt', 5, 2]]);
  });

  it('leaves out families that sold nothing and keeps to the limit', () => {
    expect(rankBestSellers(groups, new Map(), 10)).toEqual([]);
    expect(rankBestSellers(groups, new Map([[1, 1], [3, 2], [4, 3]]), 2).map((g) => g.key)).toEqual(['bag', 'cap']);
  });
});
