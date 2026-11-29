import { describe, it, expect } from 'vitest';
import { groupKey, groupProducts, priceRange, rankBestSellers, sortAndFilterGroups, type ShopFilter, type SortableGroup } from './productGroups';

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
    // The same name in two shops is two cards: a card is bought from one shop.
    expect(groupKey({ name: 'T-shirt', categoryId: 1, shopId: 1 })).not.toBe(groupKey({ name: 'T-shirt', categoryId: 1, shopId: 2 }));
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

describe('shop front sort and filter', () => {
  const card = (name: string, o: Partial<SortableGroup> = {}) => ({ name, minPrice: 100, maxPrice: 100, inStock: true, onSale: false, newestAt: 0, soldQty: 0, ...o });
  const cards = [
    card('a', { minPrice: 300, maxPrice: 300, newestAt: 1, soldQty: 5 }),
    card('b', { minPrice: 100, maxPrice: 200, newestAt: 3, onSale: true }),
    card('c', { minPrice: 50, maxPrice: 50, newestAt: 2, soldQty: 9, inStock: false }),
    card('d', { minPrice: 150, maxPrice: 150, newestAt: 0, soldQty: 5 }),
  ];
  const names = (f: ShopFilter) => sortAndFilterGroups(cards, f).map((c) => c.name).join('');
  it('keeps the shop order by default, sold out last', () => expect(names({})).toBe('abdc'));
  it('sorts by price, newest and best selling (ties keep the shop order)', () => {
    expect(names({ sort: 'price_asc' })).toBe('bdac');
    expect(names({ sort: 'price_desc' })).toBe('abdc');
    expect(names({ sort: 'newest' })).toBe('badc');
    expect(names({ sort: 'best_selling' })).toBe('adbc');
  });
  it('filters stock, promotions and a price range that overlaps the card range', () => {
    expect(names({ inStock: true })).toBe('abd');
    expect(names({ onSale: true })).toBe('b');
    expect(names({ minPrice: 160, maxPrice: 250 })).toBe('b');
    expect(names({ maxPrice: 120 })).toBe('bc');
  });
});
