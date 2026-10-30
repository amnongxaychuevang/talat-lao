import { describe, it, expect } from 'vitest';
import { billTotals, billProfit, canMove, canSeeOrder, customerMayCancel, guestOwnsOrder, isOverdueUnpaid, mayMoveTo, nextStatuses, stockDeltas } from './orderRules';

describe('billTotals', () => {
  it('does not charge freebie or claim lines and adds shipping after the discount', () => {
    const lines = [
      { qty: 3, unitPrice: 180, status: 'normal' as const },
      { qty: 1, unitPrice: 180, status: 'freebie' as const },
      { qty: 1, unitPrice: 50, status: 'claim' as const },
    ];
    expect(billTotals(lines, 10, 35)).toEqual({ subtotal: 540, discount: 10, shippingCost: 35, totalAmount: 565 });
  });

  it('never lets the discount go above the goods', () => {
    expect(billTotals([{ qty: 1, unitPrice: 100, status: 'normal' }], 500, 40).totalAmount).toBe(40);
  });
});

describe('billProfit', () => {
  it('counts the cost of free pieces but leaves shipping out', () => {
    const lines = [
      { qty: 3, unitPrice: 180, costPrice: 90, status: 'normal' as const },
      { qty: 1, unitPrice: 0, costPrice: 90, status: 'freebie' as const },
    ];
    expect(billProfit(lines, 540, 10)).toEqual({ totalCost: 360, profit: 170 });
  });
});

describe('status rules', () => {
  it('only admin sends a paid bill to the pack team', () => {
    expect(canMove('paid', 'confirmed')).toBe(true);
    expect(mayMoveTo('admin', 'confirmed')).toBe(true);
    expect(mayMoveTo('employee', 'confirmed')).toBe(false);
    expect(mayMoveTo('pack_team', 'confirmed')).toBe(false);
  });

  it('pack team packs and ships but cannot touch payment or cancel', () => {
    expect(nextStatuses('confirmed', 'pack_team')).toEqual(['packed', 'pack_failed']);
    expect(nextStatuses('packed', 'pack_team')).toEqual(['shipped', 'pack_failed']);
    expect(mayMoveTo('pack_team', 'paid')).toBe(false);
    expect(mayMoveTo('pack_team', 'cancelled')).toBe(false);
  });

  it('an unpaid bill cannot skip to packing, and shipped is final', () => {
    expect(canMove('pending_payment', 'confirmed')).toBe(false);
    expect(nextStatuses('shipped', 'admin')).toEqual([]);
  });
});

describe('stockDeltas', () => {
  it('splitting 4 pcs into 3 + 1 freebie does not move stock', () => {
    const before = [{ productId: 1, qty: 4 }];
    const after = [{ productId: 1, qty: 3 }, { productId: 1, qty: 1 }];
    expect(stockDeltas(before, after).size).toBe(0);
  });

  it('adds and returns the difference only', () => {
    const deltas = stockDeltas([{ productId: 1, qty: 4 }, { productId: 2, qty: 2 }], [{ productId: 1, qty: 6 }, { productId: 3, qty: 1 }]);
    expect(Object.fromEntries(deltas)).toEqual({ 1: 2, 2: -2, 3: 1 });
  });
});

describe('who may see a bill', () => {
  const bill = { customerId: 7, status: 'paid' as const, contactPhone: '081-234-5678' };

  it('customers see only their own', () => {
    expect(canSeeOrder(bill, { userId: 7, role: 'customer' })).toBe(true);
    expect(canSeeOrder(bill, { userId: 8, role: 'customer' })).toBe(false);
  });

  it('pack team sees only bills sent to packing', () => {
    expect(canSeeOrder(bill, { userId: 1, role: 'pack_team' })).toBe(false);
    expect(canSeeOrder({ ...bill, status: 'confirmed' }, { userId: 1, role: 'pack_team' })).toBe(true);
  });

  it('sales desk sees everything; nobody signed out does', () => {
    expect(canSeeOrder(bill, { userId: 1, role: 'employee' })).toBe(true);
    expect(canSeeOrder(bill, null)).toBe(false);
  });

  it('guests match by phone digits, never by an empty phone', () => {
    expect(guestOwnsOrder(bill, '0812345678')).toBe(true);
    expect(guestOwnsOrder(bill, '0812345679')).toBe(false);
    expect(guestOwnsOrder({ contactPhone: '' }, '')).toBe(false);
  });
});

describe('unpaid bills', () => {
  const placed = new Date(Date.UTC(2026, 10, 1, 8, 0));
  const later = (h: number) => new Date(placed.getTime() + h * 3_600_000);
  const bill = { status: 'pending_payment' as const, channel: 'online', slipStatus: 'none', createdAt: placed };

  it('cancels an online bill with no slip once the hours have passed', () => {
    expect(isOverdueUnpaid(bill, 24, later(23.9))).toBe(false);
    expect(isOverdueUnpaid(bill, 24, later(24))).toBe(true);
    expect(isOverdueUnpaid({ ...bill, slipStatus: 'rejected' }, 24, later(30))).toBe(true);
  });

  it('leaves alone: slip waiting, paid, staff bills, and 0 hours', () => {
    expect(isOverdueUnpaid({ ...bill, slipStatus: 'pending_review' }, 24, later(99))).toBe(false);
    expect(isOverdueUnpaid({ ...bill, status: 'paid' }, 24, later(99))).toBe(false);
    expect(isOverdueUnpaid({ ...bill, channel: 'staff' }, 24, later(99))).toBe(false);
    expect(isOverdueUnpaid(bill, 0, later(999))).toBe(false);
  });

  it('lets the customer cancel only before a slip is waiting or the bill is paid', () => {
    expect(customerMayCancel(bill)).toBe(true);
    expect(customerMayCancel({ ...bill, slipStatus: 'rejected' })).toBe(true);
    expect(customerMayCancel({ ...bill, slipStatus: 'pending_review' })).toBe(false);
    expect(customerMayCancel({ ...bill, status: 'paid' })).toBe(false);
  });
});
