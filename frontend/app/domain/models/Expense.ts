import type { ApprovalStatus } from './Approval';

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
