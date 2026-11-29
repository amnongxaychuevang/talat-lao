import type { StockMoveRef } from '../stockMoves';
import type { ITransactional, Tx } from './Transaction';

export interface OrderLineInput {
  itemId?: number;
  productId: number;
  qty: number;
  unitPrice: number;
  costPrice: number;
  status: string;
  note?: string | null;
}

export interface ShopForSale {
  shopId: number;
  name: string;
  isActive: boolean;
  deleted: boolean;
  /** End of the shop's trial or paid package (null = none yet). */
  planEndsAt: Date | null;
}

export interface IOrderRepository extends ITransactional {
  generateOrderNo(): string;
  getById(orderId: number, tx?: Tx): Promise<any>;
  /** Active and inactive products by id, for pricing a bill. */
  productsForSale(productIds: number[], tx: Tx): Promise<Map<number, any>>;
  /** The shops selling these goods, with what decides whether they take orders now. */
  shopsForSale(shopIds: number[], tx: Tx): Promise<Map<number, ShopForSale>>;
  /** Minus takes pieces off the shelf (refused when there are not enough), plus puts them back. */
  moveStock(deltas: Map<number, number>, tx: Tx, ref?: StockMoveRef): Promise<void>;
  create(data: any, lines: OrderLineInput[], tx: Tx): Promise<any>;
  update(orderId: number, data: any, tx?: Tx): Promise<any>;
  replaceItems(orderId: number, lines: OrderLineInput[], tx: Tx): Promise<void>;
  delete(orderId: number, tx: Tx): Promise<unknown>;
  findOtherWithSlipHash(slipHash: string, orderId: number): Promise<any | null>;
  findOtherWithPaymentRef(paymentRef: string, orderId: number): Promise<any | null>;
  /** Ids of online bills placed before the cutoff, still unpaid with no slip waiting. */
  listUnpaidOnlineBefore(cutoff: Date): Promise<number[]>;
}
