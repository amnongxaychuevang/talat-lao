import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { CashLedger, DailyRow, Dashboard, DateRange, ExpenseReport, SalesSummary, StockReport, TopProduct } from '../../domain/models/Report';

// Money reports are admin only; the dashboard is shared with employees (without money).
export const reportRepository = {
  async getDashboard() {
    const res = await useApiClient()<ApiResponse<Dashboard>>(API_ENDPOINTS.reports.dashboard);
    return res.data;
  },

  async getSummary(range: DateRange = {}) {
    const res = await useApiClient()<ApiResponse<{ from: string; to: string; summary: SalesSummary }>>(withQuery(API_ENDPOINTS.reports.summary, { ...range }));
    return res.data;
  },

  async getDaily(range: DateRange = {}) {
    const res = await useApiClient()<ApiResponse<{ days: DailyRow[] }>>(withQuery(API_ENDPOINTS.reports.daily, { ...range }));
    return res.data.days;
  },

  async getTopProducts(range: DateRange = {}) {
    const res = await useApiClient()<ApiResponse<{ products: TopProduct[] }>>(withQuery(API_ENDPOINTS.reports.topProducts, { ...range }));
    return res.data.products;
  },

  async getStock(params: { search?: string; page?: number; limit?: number } | string = '') {
    const query = typeof params === 'string' ? { search: params } : params;
    const res = await useApiClient()<ApiResponse<StockReport>>(withQuery(API_ENDPOINTS.reports.stock, query));
    return res.data;
  },

  async getExpenses(range: DateRange = {}) {
    const res = await useApiClient()<ApiResponse<ExpenseReport>>(withQuery(API_ENDPOINTS.reports.expenses, { ...range }));
    return res.data;
  },

  async getCashLedger(range: DateRange = {}) {
    const res = await useApiClient()<ApiResponse<CashLedger>>(withQuery(API_ENDPOINTS.reports.cash, { ...range }));
    return res.data;
  },

  async addCashAdjustment(input: { type: 'opening' | 'deposit' | 'withdraw'; amount: number; note?: string; occurredAt?: string }) {
    await useApiClient()(API_ENDPOINTS.reports.cashAdjustments, { method: 'POST', body: input });
  },

  async deleteCashAdjustment(adjustmentId: number) {
    await useApiClient()(path(API_ENDPOINTS.reports.cashAdjustment, { id: adjustmentId }), { method: 'DELETE' });
  },
};
