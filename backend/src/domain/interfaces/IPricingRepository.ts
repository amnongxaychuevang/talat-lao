import type { PriceTier } from '../pricing';
import type { Tx } from './Transaction';

/** productId → that customer's step prices. */
export type TierMap = Map<number, PriceTier[]>;

export interface IPricingRepository {
  tierMap(customerId: number | null | undefined, productIds?: number[], tx?: Tx): Promise<TierMap>;
  /** A regular customer's percent off everything; null for none (and for guests). */
  discountPercent(customerId: number | null | undefined, tx?: Tx): Promise<number | null>;
}
