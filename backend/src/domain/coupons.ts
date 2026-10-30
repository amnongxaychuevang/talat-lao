import { fail } from './errors';
import { round2 } from './money';

export type CouponType = 'percent' | 'amount';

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
}

/** Why a code cannot be used right now; the screens translate these. */
export type CouponRefusal = 'not_found' | 'inactive' | 'not_started' | 'expired' | 'used_up' | 'below_minimum';

/** Codes are typed by people: KHAIDEE10, khaidee10 and " KhaiDee10 " are the same code. */
export const normalizeCode = (code: string | null | undefined) => (code ?? '').trim().toUpperCase();

// No 0/O or 1/I: a code read out over the phone or copied from a photo should not be mistyped.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GENERATED_CODE_LENGTH = 8;

/** A code for when the shop leaves the box empty. `pick(n)` returns a whole number from 0 to n-1. */
export const generateCouponCode = (pick: (n: number) => number) =>
  Array.from({ length: GENERATED_CODE_LENGTH }, () => CODE_ALPHABET[pick(CODE_ALPHABET.length)]).join('');

/**
 * What a coupon takes off a goods subtotal, or why it cannot be used.
 * Percent: that share of the subtotal, up to maxDiscount when set. Amount: that many kip.
 * Never more than the subtotal itself; shipping is never discounted.
 */
export function couponDiscount(coupon: CouponRule | null, subtotal: number, now: Date = new Date()):
  { ok: true; discount: number } | { ok: false; reason: CouponRefusal; minSubtotal?: number } {
  if (!coupon) return { ok: false, reason: 'not_found' };
  if (!coupon.isActive) return { ok: false, reason: 'inactive' };
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, reason: 'not_started' };
  if (coupon.endsAt && now >= coupon.endsAt) return { ok: false, reason: 'expired' };
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return { ok: false, reason: 'used_up' };
  const minSubtotal = Number(coupon.minSubtotal);
  if (subtotal < minSubtotal) return { ok: false, reason: 'below_minimum', minSubtotal };

  let discount = coupon.type === 'percent' ? round2((subtotal * Number(coupon.value)) / 100) : Number(coupon.value);
  if (coupon.type === 'percent' && coupon.maxDiscount != null) discount = Math.min(discount, Number(coupon.maxDiscount));
  return { ok: true, discount: round2(Math.min(discount, subtotal)) };
}

/** Checks a coupon before it is saved. */
export function assertValidCoupon(c: { code: string; type: CouponType; value: number; startsAt?: Date | null; endsAt?: Date | null }) {
  if (!/^[A-Z0-9_-]{3,40}$/.test(c.code)) throw fail('Code must be 3-40 letters, numbers, dash or underscore');
  if (!(Number(c.value) > 0)) throw fail('Discount must be more than 0');
  if (c.type === 'percent' && Number(c.value) > 100) throw fail('A percent discount cannot be more than 100');
  if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) throw fail('Coupon must end after it starts');
}
