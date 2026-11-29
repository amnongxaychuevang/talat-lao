import { describe, expect, it } from 'vitest';
import { assertValidDeal, billDeals, dealDiscountFor, dealRunning, freePieces } from './deals';

describe('freePieces (buy 2 get 1)', () => {
  it('one free per three, nothing for a partial group up to the "buy" pieces', () => {
    expect(freePieces(2, 2, 1)).toBe(0);
    expect(freePieces(3, 2, 1)).toBe(1);
    expect(freePieces(5, 2, 1)).toBe(1);
    expect(freePieces(6, 2, 1)).toBe(2);
  });
  it('buy 3 get 2: a partial group beyond the "buy" pieces is partly free', () => {
    expect(freePieces(4, 3, 2)).toBe(1);
    expect(freePieces(5, 3, 2)).toBe(2);
  });
});

describe('dealDiscountFor', () => {
  const deal = { buyQty: 2, freeQty: 1, productIds: [1, 2] };
  it('gives the cheapest pieces, mixing products of the deal', () => {
    expect(dealDiscountFor([{ productId: 1, unitPrice: 100, qty: 2 }, { productId: 2, unitPrice: 60, qty: 1 }], deal)).toBe(60);
    expect(dealDiscountFor([{ productId: 1, unitPrice: 100, qty: 6 }], deal)).toBe(200);
  });
  it('ignores products outside the deal and lines that are already free', () => {
    expect(dealDiscountFor([{ productId: 1, unitPrice: 100, qty: 2 }, { productId: 9, unitPrice: 10, qty: 5 }], deal)).toBe(0);
    expect(dealDiscountFor([{ productId: 1, unitPrice: 100, qty: 2 }, { productId: 2, unitPrice: 0, qty: 1, status: 'freebie' }], deal)).toBe(0);
  });
});

describe('billDeals', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const base = { name: 'x', buyQty: 1, freeQty: 1, isActive: true };
  it('adds running deals only', () => {
    const deals = [
      { ...base, dealId: 1, productIds: [1] },
      { ...base, dealId: 2, productIds: [2], endsAt: '2026-11-30T00:00:00Z' },
      { ...base, dealId: 3, productIds: [3], isActive: false },
    ];
    const lines = [1, 2, 3].map((productId) => ({ productId, unitPrice: 50, qty: 2 }));
    const r = billDeals(lines, deals, now);
    expect(r.discount).toBe(50);
    expect(r.applied.map((a) => a.dealId)).toEqual([1]);
  });
  it('knows when a deal runs', () => {
    expect(dealRunning({ isActive: true, startsAt: '2026-12-02T00:00:00Z' }, now)).toBe(false);
    expect(dealRunning({ isActive: true, startsAt: '2026-11-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z' }, now)).toBe(true);
  });
});

describe('assertValidDeal', () => {
  it('needs whole quantities, products and an end after the start', () => {
    expect(() => assertValidDeal({ buyQty: 2, freeQty: 1, productIds: [1] })).not.toThrow();
    expect(() => assertValidDeal({ buyQty: 0, freeQty: 1, productIds: [1] })).toThrow();
    expect(() => assertValidDeal({ buyQty: 2, freeQty: 1, productIds: [] })).toThrow();
    expect(() => assertValidDeal({ buyQty: 2, freeQty: 1, productIds: [1], startsAt: '2026-12-02', endsAt: '2026-12-01' })).toThrow();
  });
});
