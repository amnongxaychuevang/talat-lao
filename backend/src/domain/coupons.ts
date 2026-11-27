import { fail } from './errors';
import { round2 } from './money';

export type CouponType = 'percent' | 'amount' | 'free_shipping';

export interface CouponRule {
  type: CouponType;
  value: number | string | { toString(): string };
  maxDiscount: number | string | { toString(): string } | null;
  minSubtotal: number | string | { toString(): string };
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  maxUsesPerCustomer?: number | null;
  firstOrderOnly?: boolean;
  categoryId?: number | null;
}

/** What the rules need to know about this bill and this buyer. */
export interface CouponContext {
  subtotal: number;
  /** Goods total per category (for a coupon limited to one category). */
  byCategory?: Map<number | null, number>;
  /** Shipping of this bill; unknown while previewing (0). */
  shipping?: number;
  /** Times this buyer (account, else phone) already used this coupon. */
  buyerUses?: number;
  /** The buyer has an earlier bill that was not cancelled. */
  buyerHasOrders?: boolean;
}

/** Why a code cannot be used right now; the screens translate these. */
export type CouponRefusal = 'not_found' | 'inactive' | 'not_started' | 'expired' | 'used_up' | 'below_minimum'
  | 'per_customer_used' | 'first_order_only' | 'no_eligible_items';

/** Codes are typed by people: TALATLAO10, talatlao10 and " TalatLao10 " are the same code. */
export const normalizeCode = (code: string | null | undefined) => (code ?? '').trim().toUpperCase();

// No 0/O or 1/I: a code read out over the phone or copied from a photo should not be mistyped.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GENERATED_CODE_LENGTH = 8;

/** A code for when the shop leaves the box empty. `pick(n)` returns a whole number from 0 to n-1. */
export const generateCouponCode = (pick: (n: number) => number) =>
  Array.from({ length: GENERATED_CODE_LENGTH }, () => CODE_ALPHABET[pick(CODE_ALPHABET.length)]).join('');

/**
 * What a coupon takes off, or why it cannot be used.
 * Percent: that share of the goods, up to maxDiscount when set. Amount: that many kip, at most the goods.
 * Free shipping: the bill's shipping. A coupon for one category counts only that category's goods
 * (also for the minimum). Per-buyer and first-order limits count the buyer's earlier, not cancelled bills.
 */
export function couponDiscount(coupon: CouponRule | null, input: number | CouponContext, now: Date = new Date()):
  { ok: true; discount: number; freeShipping?: boolean } | { ok: false; reason: CouponRefusal; minSubtotal?: number } {
  const ctx: CouponContext = typeof input === 'number' ? { subtotal: input } : input;
  if (!coupon) return { ok: false, reason: 'not_found' };
  if (!coupon.isActive) return { ok: false, reason: 'inactive' };
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, reason: 'not_started' };
  if (coupon.endsAt && now >= coupon.endsAt) return { ok: false, reason: 'expired' };
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return { ok: false, reason: 'used_up' };
  if (coupon.maxUsesPerCustomer != null && (ctx.buyerUses ?? 0) >= coupon.maxUsesPerCustomer) return { ok: false, reason: 'per_customer_used' };
  if (coupon.firstOrderOnly && ctx.buyerHasOrders) return { ok: false, reason: 'first_order_only' };

  const goods = coupon.categoryId != null ? round2(ctx.byCategory?.get(coupon.categoryId) ?? 0) : ctx.subtotal;
  if (coupon.categoryId != null && goods <= 0) return { ok: false, reason: 'no_eligible_items' };
  const minSubtotal = Number(coupon.minSubtotal);
  if (goods < minSubtotal) return { ok: false, reason: 'below_minimum', minSubtotal };

  if (coupon.type === 'free_shipping') return { ok: true, discount: round2(ctx.shipping ?? 0), freeShipping: true };
  let discount = coupon.type === 'percent' ? round2((goods * Number(coupon.value)) / 100) : Number(coupon.value);
  if (coupon.type === 'percent' && coupon.maxDiscount != null) discount = Math.min(discount, Number(coupon.maxDiscount));
  return { ok: true, discount: round2(Math.min(discount, goods)) };
}

/** Checks a coupon before it is saved. */
export function assertValidCoupon(c: { code: string; type: CouponType; value: number; startsAt?: Date | null; endsAt?: Date | null }) {
  if (!/^[A-Z0-9_-]{3,40}$/.test(c.code)) throw fail('Code must be 3-40 letters, numbers, dash or underscore');
  if (c.type !== 'free_shipping' && !(Number(c.value) > 0)) throw fail('Discount must be more than 0');
  if (c.type === 'percent' && Number(c.value) > 100) throw fail('A percent discount cannot be more than 100');
  if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) throw fail('Coupon must end after it starts');
}
