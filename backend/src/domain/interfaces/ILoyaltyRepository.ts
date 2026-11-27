import type { Tx } from './Transaction';
import type { LoyaltyReason, LoyaltyRules } from '../loyalty';

export interface ILoyaltyRepository {
  rules(tx?: Tx): Promise<LoyaltyRules>;
  balance(userId: number, tx?: Tx): Promise<number>;
  add(entry: { userId: number; orderId?: number | null; points: number; reason: LoyaltyReason; note?: string | null; createdBy?: number | null }, tx?: Tx): Promise<unknown>;
}
