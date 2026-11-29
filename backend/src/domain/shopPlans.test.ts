import { describe, expect, it } from 'vitest';
import { addMonths, assertValidPlan, daysLeft, extendPlan, extendPlanByDays, planState, shopTakesOrders } from './shopPlans';

const now = new Date('2026-11-28T12:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000);

describe('planState', () => {
  it('has no plan without an end date', () => expect(planState(null, now)).toBe('none'));
  it('is active well before the end', () => expect(planState(inDays(30), now)).toBe('active'));
  it('warns in the last 7 days', () => expect(planState(inDays(7), now)).toBe('expiring'));
  it('is expired at or after the end', () => {
    expect(planState(now, now)).toBe('expired');
    expect(planState(inDays(-1), now)).toBe('expired');
  });
});

describe('daysLeft', () => {
  it('rounds up partial days and never goes below zero', () => {
    expect(daysLeft(inDays(1.2), now)).toBe(2);
    expect(daysLeft(inDays(-3), now)).toBe(0);
    expect(daysLeft(null, now)).toBe(0);
  });
});

describe('shopTakesOrders', () => {
  it('needs an approved, not deleted shop inside its plan', () => {
    expect(shopTakesOrders({ isActive: true, planEndsAt: inDays(10) }, now)).toBe(true);
    expect(shopTakesOrders({ isActive: true, planEndsAt: inDays(3) }, now)).toBe(true);
    expect(shopTakesOrders({ isActive: false, planEndsAt: inDays(10) }, now)).toBe(false);
    expect(shopTakesOrders({ isActive: true, deleted: true, planEndsAt: inDays(10) }, now)).toBe(false);
    expect(shopTakesOrders({ isActive: true, planEndsAt: inDays(-1) }, now)).toBe(false);
    expect(shopTakesOrders({ isActive: true, planEndsAt: null }, now)).toBe(false);
  });
});

describe('addMonths', () => {
  it('keeps the day of month', () => expect(addMonths(new Date('2026-01-15T00:00:00Z'), 3).toISOString()).toBe('2026-04-15T00:00:00.000Z'));
  it('ends on the last day of a shorter month', () => expect(addMonths(new Date('2026-01-31T00:00:00Z'), 1).toISOString()).toBe('2026-02-28T00:00:00.000Z'));
  it('crosses the year', () => expect(addMonths(new Date('2026-11-30T00:00:00Z'), 12).toISOString()).toBe('2027-11-30T00:00:00.000Z'));
});

describe('extendPlan', () => {
  it('adds paid time after the time still left', () => {
    const r = extendPlan(inDays(10), 1, now);
    expect(r.periodStart.getTime()).toBe(inDays(10).getTime());
  });
  it('starts now when the plan already ran out (closed days are not paid for)', () => {
    const r = extendPlan(inDays(-20), 3, now);
    expect(r.periodStart.getTime()).toBe(now.getTime());
    expect(r.periodEnd.toISOString()).toBe('2027-02-28T12:00:00.000Z');
  });
  it('refuses zero months', () => expect(() => extendPlan(null, 0, now)).toThrow());
});

describe('assertValidPlan', () => {
  it('accepts 1–36 whole months and a price of zero or more', () => {
    expect(() => assertValidPlan({ months: 12, price: 500000 })).not.toThrow();
    expect(() => assertValidPlan({ months: 0, price: 1 })).toThrow();
    expect(() => assertValidPlan({ months: 1.5, price: 1 })).toThrow();
    expect(() => assertValidPlan({ months: 1, price: -1 })).toThrow();
  });
});

describe('extendPlanByDays', () => {
  it('adds days after the time left, or from now when it ran out', () => {
    expect(extendPlanByDays(inDays(5), 30, now).periodEnd.getTime()).toBe(inDays(35).getTime());
    expect(extendPlanByDays(inDays(-5), 30, now).periodEnd.getTime()).toBe(inDays(30).getTime());
  });
  it('refuses zero or fractional days', () => {
    expect(() => extendPlanByDays(null, 0, now)).toThrow();
    expect(() => extendPlanByDays(null, 1.5, now)).toThrow();
  });
});
