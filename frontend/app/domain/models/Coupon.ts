export type CouponType = 'percent' | 'amount' | 'free_shipping';

/** Why the server would not take a code; translated as coupon.refused_<reason>. */
export type CouponRefusal = 'not_found' | 'inactive' | 'not_started' | 'expired' | 'used_up' | 'below_minimum'
  | 'per_customer_used' | 'first_order_only' | 'no_eligible_items'
  /** The code belongs to a shop that has nothing in this cart. */
  | 'other_shop';

/** A discount code as the admin sees it. */
export interface Coupon {
  couponId: number;
  code: string;
  type: CouponType;
  /** Percent (1–100) or kip. */
  value: number;
  /** Cap for a percent coupon; null = none. */
  maxDiscount: number | null;
  minSubtotal: number;
  startsAt: string | null;
  endsAt: string | null;
  /** null = no limit. */
  maxUses: number | null;
  usedCount: number;
  /** Optional limits: uses per buyer, new buyers only, one category's goods only. */
  maxUsesPerCustomer: number | null;
  firstOrderOnly: boolean;
  categoryId: number | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
}

export type CouponInput = Partial<Omit<Coupon, 'couponId' | 'usedCount' | 'createdAt'>>;

/** What a code takes off this cart, worked out by the server from the products and quantities. */
export type CouponCheck =
  /** shopId: the shop whose bill the discount lands on. */
  | { code: string; subtotal: number; ok: true; discount: number; freeShipping?: boolean; shopId?: number | null }
  | { code: string; subtotal: number; ok: false; reason: CouponRefusal; minSubtotal?: number };

export const COUPON_TYPES: CouponType[] = ['percent', 'amount', 'free_shipping'];
