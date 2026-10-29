import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Expense, ExpenseInput } from '../../domain/models/Expense';

// Shop expenses; an employee's count only after an admin approves.
export const expenseRepository = {
  async getExpenses(params: ListParams & { status?: string; category?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'expenses', Expense>>>(withQuery(API_ENDPOINTS.expenses.list, params));
    return res.data;
  },

  async createExpense(input: ExpenseInput) {
    const res = await useApiClient()<ApiResponse<{ expense: Expense }>>(API_ENDPOINTS.expenses.list, { method: 'POST', body: input });
    return res.data.expense;
  },

  async decideExpense(expenseId: number, decision: 'approve' | 'reject') {
    const endpoint = decision === 'approve' ? API_ENDPOINTS.expenses.approve : API_ENDPOINTS.expenses.reject;
    const res = await useApiClient()<ApiResponse<{ expense: Expense }>>(path(endpoint, { id: expenseId }), { method: 'PATCH' });
    return res.data.expense;
  },
};
