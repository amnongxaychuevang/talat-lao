import type { StockMoveRef } from '../stockMoves';
import type { ITransactional, Tx } from './Transaction';

export type ReviewDecision = 'approved' | 'rejected';

export interface ImportLine {
  productId: number;
  qty: number;
  costPerUnit: number;
  /** Only for products that track expiry (domain/expiry.ts). */
  lotNo?: string | null;
  expiryDate?: Date | null;
}

/** Receiving bills: employees fill them in, an admin approves before stock moves. */
export interface IStockImportRepository extends ITransactional {
  getById(importId: number, tx?: Tx): Promise<any>;
  /** productId → current cost, for the products that exist. */
  productCosts(productIds: number[], shopId?: number): Promise<Map<number, number>>;
  /** Which of these products track expiry dates. */
  trackingExpiry(productIds: number[]): Promise<Set<number>>;
  create(data: { items: ImportLine[]; note?: string; createdBy: number; totalCost: number; supplierId?: number | null; poId?: number | null; shopId: number }): Promise<any>;
  update(importId: number, data: { items?: ImportLine[]; note?: string; totalCost?: number; supplierId?: number | null }): Promise<any>;
  /** Marks a pending bill decided; false when it was not pending any more. */
  claimPending(importId: number, decision: ReviewDecision, adminId: number, tx?: Tx): Promise<boolean>;
  /** Lines in product id order, so two approvals never lock each other. */
  items(importId: number, tx: Tx): Promise<ImportLine[]>;
  shelf(productId: number, tx: Tx): Promise<{ stockQty: number; costPrice: number }>;
  receive(productId: number, qty: number, newCost: number, tx: Tx, ref?: StockMoveRef): Promise<void>;
}

export interface AdjustmentLine {
  productId: number;
  /** Minus takes pieces off the shelf, plus puts found pieces back. */
  qtyChange: number;
}

export interface IStockAdjustmentRepository extends ITransactional {
  getById(adjustmentId: number, tx?: Tx): Promise<any>;
  countProducts(productIds: number[], shopId?: number): Promise<number>;
  create(data: { lines: AdjustmentLine[]; reason: string; note?: string; createdBy: number; shopId: number }): Promise<any>;
  claimPending(adjustmentId: number, decision: ReviewDecision, adminId: number, tx?: Tx): Promise<boolean>;
  /** Lines in product id order, with the product's sku and current cost. */
  items(adjustmentId: number, tx: Tx): Promise<{ itemId: number; productId: number; qtyChange: number; sku: string; costPrice: number }[]>;
  /** Moves the shelf count; false when taking off more than is there. */
  moveShelf(productId: number, qtyChange: number, tx: Tx, ref?: StockMoveRef): Promise<boolean>;
  setItemCost(itemId: number, costPerUnit: number, tx: Tx): Promise<void>;
  setTotalValue(adjustmentId: number, totalValue: number, tx: Tx): Promise<void>;
  /** Only for an adjustment that never took effect. */
  deletePending(adjustmentId: number): Promise<void>;
}
