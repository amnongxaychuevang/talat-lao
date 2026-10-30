import type { Tx } from './Transaction';

export interface ICouponRepository {
  /** The coupon with this (already normalised) code, or null. */
  findByCode(code: string, tx?: Tx): Promise<any | null>;
  /** Counts one use, atomically: false when it was used up in the meantime. */
  claimUse(couponId: number, tx: Tx): Promise<boolean>;
}
