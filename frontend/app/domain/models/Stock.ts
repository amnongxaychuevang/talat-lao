import type { ApprovalStatus } from './Approval';

// Receiving bills (stock in, with this round's cost).
export interface StockImportItem {
  itemId: number;
  productId: number;
  sku: string;
  name: string;
  qty: number;
  /** The product asks for an expiry date on each line (an option per product). */
  tracksExpiry: boolean;
  lotNo: string | null;
  /** YYYY-MM-DD */
  expiryDate: string | null;
  // Admin only
  costPerUnit?: number;
  currentCost?: number;
}

export interface StockImport {
  importId: number;
  importNo: string;
  status: ApprovalStatus;
  note: string | null;
  supplier?: { supplierId: number; name: string } | null;
  purchaseOrder?: { poId: number; poNo: string } | null;
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  totalQty: number;
  totalCost?: number;
  items: StockImportItem[];
}

export interface StockImportInput {
  items: { productId: number; qty: number; costPerUnit?: number; lotNo?: string | null; expiryDate?: string | null }[];
  note?: string;
  /** Who the goods came from (optional). */
  supplierId?: number | null;
  approveNow?: boolean;
}

// Stock adjustments: damaged, lost or miscounted pieces.
export type AdjustmentReason = 'damaged' | 'lost' | 'count_correction' | 'sample' | 'other';
export const ADJUSTMENT_REASONS: AdjustmentReason[] = ['damaged', 'lost', 'count_correction', 'sample', 'other'];

export interface StockAdjustmentItem {
  itemId: number;
  productId: number;
  sku: string;
  name: string;
  /** Minus = taken off the shelf, plus = found. */
  qtyChange: number;
  stockQty: number;
  // Admin only
  costPerUnit?: number;
}

export interface StockAdjustment {
  adjustmentId: number;
  adjustmentNo: string;
  reason: AdjustmentReason;
  status: ApprovalStatus;
  note: string | null;
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  /** Admin only: qty × cost, negative = written off. */
  totalValue?: number;
  items: StockAdjustmentItem[];
}

export interface StockAdjustmentInput {
  reason: AdjustmentReason;
  items: { productId: number; qtyChange: number }[];
  note?: string;
}

/** Why a shelf count changed (the stock card). */
export type StockMoveReason = 'opening' | 'sale' | 'order_edit' | 'cancel' | 'order_delete' | 'return' | 'import' | 'adjustment' | 'manual';

export interface StockMovement {
  movementId: number;
  qtyChange: number;
  balanceAfter: number;
  reason: StockMoveReason;
  docNo: string | null;
  username: string | null;
  createdAt: string;
}

export interface StockCard {
  product: { productId: number; sku: string; name: string; color: string | null; size: string | null; stockQty: number };
  movements: StockMovement[];
  total: number;
  page: number;
  limit: number;
  totals: { in: number; out: number };
}
