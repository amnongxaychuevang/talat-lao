import type { ShippingRateRule } from '../shipping';
import type { Tx } from './Transaction';

export interface IShippingRepository {
  find(courier: string, tx?: Tx): Promise<(ShippingRateRule & { isActive: boolean }) | null>;
}
