import { describe, expect, it } from 'vitest';
import { mayReturn, planReturn, refundForReturn } from './returns';

const bill = {
  subtotal: 300000,
  discount: 30000, // 10% off the whole bill
  items: [
    { itemId: 1, productId: 10, qty: 2, unitPrice: 100000, costPrice: 40000, status: 'normal' },
    { itemId: 2, productId: 11, qty: 1, unitPrice: 100000, costPrice: 50000, status: 'normal' },
    { itemId: 3, productId: 11, qty: 1, unitPrice: 0, costPrice: 50000, status: 'freebie' },
  ],
};

describe('mayReturn', () => {
  it('after the parcel left, or a paid bill handed over at the shop', () => {
    expect(mayReturn({ status: 'shipped', courier: 'hal' })).toBe(true);
    expect(mayReturn({ status: 'paid', courier: 'pickup' })).toBe(true);
    expect(mayReturn({ status: 'packed', courier: 'hal' })).toBe(false);
    expect(mayReturn({ status: 'pending_payment', courier: 'pickup' })).toBe(false);
    expect(mayReturn({ status: 'cancelled', courier: 'pickup' })).toBe(false);
  });
});

describe('planReturn', () => {
  it('takes back the sale with the bill discount shared out, and the cost of every piece', () => {
    const plan = planReturn(bill, new Map(), [{ itemId: 1, qty: 1, restock: true }]);
    expect(plan.goodsValue).toBe(90000); // 100,000 less 10%
    expect(plan.costValue).toBe(40000);
    expect(plan.damagedCost).toBe(0);
    expect([...plan.restock]).toEqual([[10, -1]]);
  });

  it('writes damaged pieces off at cost and keeps them off the shelf; a freebie brings no money back', () => {
    const plan = planReturn(bill, new Map(), [{ itemId: 2, qty: 1, restock: false }, { itemId: 3, qty: 1, restock: true }]);
    expect(plan.goodsValue).toBe(90000);
    expect(plan.costValue).toBe(100000);
    expect(plan.damagedCost).toBe(50000);
    expect([...plan.restock]).toEqual([[11, -1]]);
  });

  it('refuses more than is left, unknown lines and an empty return', () => {
    expect(() => planReturn(bill, new Map([[1, 2]]), [{ itemId: 1, qty: 1, restock: true }])).toThrow(/At most 0/);
    expect(() => planReturn(bill, new Map(), [{ itemId: 9, qty: 1, restock: true }])).toThrow(/not on the bill/);
    expect(() => planReturn(bill, new Map(), [{ itemId: 1, qty: 0, restock: true }])).toThrow(/at least one/);
  });
});

describe('refundForReturn', () => {
  it('suggests the goods value, capped by what is still refundable', () => {
    expect(refundForReturn(90000, 295000, 0)).toBe(90000);
    expect(refundForReturn(90000, 295000, 250000)).toBe(45000);
    expect(refundForReturn(90000, 295000, 0, 0)).toBe(0);
    expect(() => refundForReturn(90000, 295000, 250000, 50000)).toThrow(/between 0 and 45000/);
  });
});
