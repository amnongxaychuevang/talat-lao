import type { Tx } from './Transaction';
import type { DealRule } from '../deals';

export interface IDealRepository {
  /** Active deals of these shops, by shop, as pricing rules. */
  rulesForShops(shopIds: number[], tx?: Tx): Promise<Map<number, DealRule[]>>;
}
