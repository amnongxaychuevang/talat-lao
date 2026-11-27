import type { ITransactional, Tx } from './Transaction';

export interface ReturnItemInput {
  orderItemId: number;
  productId: number;
  qty: number;
  restock: boolean;
  unitPrice: number;
  costPrice: number;
}

export interface IReturnRepository extends ITransactional {
  generateReturnNo(): string;
  /** Pieces already taken back, per bill line. */
  returnedQtyByItem(orderId: number, tx: Tx): Promise<Map<number, number>>;
  /** Money already given back on this bill by earlier returns. */
  refundedSoFar(orderId: number, tx: Tx): Promise<number>;
  create(data: {
    returnNo: string; orderId: number; refundAmount: number; goodsValue: number; costValue: number; damagedCost: number;
    note: string | null; createdBy: number;
  }, items: ReturnItemInput[], tx: Tx): Promise<any>;
}
