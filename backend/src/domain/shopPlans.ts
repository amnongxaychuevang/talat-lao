// Shop packages: the marketplace earns from shops paying to stay open (1, 3, 6, 12 months),
// not from a commission on sales. A new shop gets a free trial; after that the shop pays for a
// package by bank transfer + slip, and the platform admin approves it (no payment gateway).
// Each shop keeps one end date (shops.plan_ends_at): trial or paid time, renewals extend it.

import { fail } from './errors';

/** Days before the end when the shop owner is warned to renew. */
export const PLAN_WARN_DAYS = 7;
/** Free trial for a newly approved shop, unless the platform admin sets another length. */
export const DEFAULT_TRIAL_DAYS = 90;

export type PlanState = 'active' | 'expiring' | 'expired' | 'none';

const DAY_MS = 24 * 60 * 60 * 1000;

export function planState(planEndsAt: Date | string | null | undefined, now: Date = new Date()): PlanState {
  if (!planEndsAt) return 'none';
  const end = new Date(planEndsAt).getTime();
  if (end <= now.getTime()) return 'expired';
  return end - now.getTime() <= PLAN_WARN_DAYS * DAY_MS ? 'expiring' : 'active';
}

export const daysLeft = (planEndsAt: Date | string | null | undefined, now: Date = new Date()) =>
  planEndsAt ? Math.max(0, Math.ceil((new Date(planEndsAt).getTime() - now.getTime()) / DAY_MS)) : 0;

/** A shop sells on the marketplace only while it is approved, not deleted, and inside its trial or package. */
export function shopTakesOrders(
  shop: { isActive: boolean; deleted?: boolean; planEndsAt: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (!shop.isActive || shop.deleted) return false;
  const state = planState(shop.planEndsAt, now);
  return state === 'active' || state === 'expiring';
}

/** Adds whole calendar months (31 Jan + 1 month = end of February, not 3 March). */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

export const addDays = (from: Date, days: number) => new Date(from.getTime() + days * DAY_MS);

/**
 * The new end date when a package is approved: paid time starts when the current time runs out,
 * or now if it already has (a lapsed shop does not pay for the days it was closed).
 */
export function extendPlan(currentEnd: Date | string | null | undefined, months: number, now: Date = new Date()) {
  if (!Number.isInteger(months) || months <= 0) throw fail('A package must be at least one month');
  const end = currentEnd ? new Date(currentEnd) : null;
  const start = end && end.getTime() > now.getTime() ? end : now;
  return { periodStart: start, periodEnd: addMonths(start, months) };
}

/** Free time given by the platform admin (trial extension, compensation): days after the time left. */
export function extendPlanByDays(currentEnd: Date | string | null | undefined, days: number, now: Date = new Date()) {
  if (!Number.isInteger(days) || days <= 0 || days > 3660) throw fail('Days must be a whole number from 1 to 3660');
  const end = currentEnd ? new Date(currentEnd) : null;
  const start = end && end.getTime() > now.getTime() ? end : now;
  return { periodStart: start, periodEnd: addDays(start, days) };
}

/** A package as the platform admin sets it up. */
export function assertValidPlan(p: { months: number; price: number }) {
  if (!Number.isInteger(p.months) || p.months < 1 || p.months > 36) throw fail('Months must be a whole number from 1 to 36');
  if (!Number.isFinite(p.price) || p.price < 0) throw fail('Price cannot be negative');
}
