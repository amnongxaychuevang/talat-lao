export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const APPROVAL_BADGE: Record<ApprovalStatus, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
};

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

export type ExpenseCategory = 'salary' | 'electricity' | 'water' | 'supplies' | 'rent' | 'other';
export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['salary', 'electricity', 'water', 'supplies', 'rent', 'other'];

export interface Expense {
  expenseId: number;
  expenseNo: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  note: string | null;
  status: ApprovalStatus;
  createdAt: string;
  approvedAt: string | null;
  creator: { userId: number; username: string } | null;
  approver: { userId: number; username: string } | null;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  note?: string;
}

export interface AuditLog {
  auditId: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  detail: unknown;
  ipAddress: string | null;
  createdAt: string;
  user: { userId: number; username: string; role: string } | null;
}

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
