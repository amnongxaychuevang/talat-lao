import type { ApprovalStatus } from './Approval';

// Receiving bills (stock in, with this round's cost).
export interface StockImportItem {
  itemId: number;
  productId: number;
  sku: string;
  name: string;
  qty: number;
  // Admin only
  costPerUnit?: number;
  currentCost?: number;
}

export interface StockImport {
  importId: number;
  importNo: string;
  status: ApprovalStatus;
  note: string | null;
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  totalQty: number;
  totalCost?: number;
  items: StockImportItem[];
}

export interface StockImportInput {
  items: { productId: number; qty: number; costPerUnit?: number }[];
  note?: string;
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
