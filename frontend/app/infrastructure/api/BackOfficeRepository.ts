import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Account, Customer, ProfileInput, Role } from '../../domain/models/User';
import type { CustomerProductPrice, PriceTier } from '../../domain/models/Catalog';
import type { AuditLog, Expense, ExpenseInput, StockAdjustment, StockAdjustmentInput, StockImport, StockImportInput } from '../../domain/models/BackOffice';

// Customers, step prices, stock-in, expenses, staff accounts and the audit log.
export const backOfficeRepository = {
  // ─── Customers ────────────────────────────────────────
  async getCustomers(params: ListParams & { status?: 'active' | 'banned' } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'customers', Customer>>>(withQuery(API_ENDPOINTS.customers.list, params));
    return res.data;
  },

  async getCustomer(customerId: number) {
    const res = await useApiClient()<ApiResponse<{ customer: Customer }>>(path(API_ENDPOINTS.customers.detail, { id: customerId }));
    return res.data.customer;
  },

  async updateCustomer(customerId: number, input: ProfileInput & { password?: string }) {
    const res = await useApiClient()<ApiResponse<{ customer: Customer }>>(path(API_ENDPOINTS.customers.detail, { id: customerId }), { method: 'PUT', body: input });
    return res.data.customer;
  },

  async setCustomerActive(customerId: number, isActive: boolean) {
    const res = await useApiClient()<ApiResponse<{ customer: Customer }>>(path(API_ENDPOINTS.customers.status, { id: customerId }), { method: 'PATCH', body: { isActive } });
    return res.data.customer;
  },

  async deleteCustomer(customerId: number) {
    await useApiClient()(path(API_ENDPOINTS.customers.detail, { id: customerId }), { method: 'DELETE' });
  },

  async getCustomerPrices(customerId: number, params: { search?: string; categoryId?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ products: CustomerProductPrice[] }>>(withQuery(path(API_ENDPOINTS.customers.prices, { id: customerId }), params));
    return res.data.products;
  },

  /** Replaces one product's steps for this customer; an empty list goes back to the shop price. */
  async setCustomerPrice(customerId: number, productId: number, tiers: PriceTier[]) {
    const res = await useApiClient()<ApiResponse<{ productId: number; tiers: PriceTier[] }>>(
      path(API_ENDPOINTS.customers.productPrice, { id: customerId, productId }),
      { method: 'PUT', body: { tiers } },
    );
    return res.data.tiers;
  },

  // ─── Stock in ─────────────────────────────────────────
  async getStockImports(params: ListParams & { status?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'imports', StockImport>>>(withQuery(API_ENDPOINTS.stockImports.list, params));
    return res.data;
  },

  async createStockImport(input: StockImportInput) {
    const res = await useApiClient()<ApiResponse<{ import: StockImport }>>(API_ENDPOINTS.stockImports.list, { method: 'POST', body: input });
    return res.data.import;
  },

  async updateStockImport(importId: number, input: Omit<StockImportInput, 'approveNow'>) {
    const res = await useApiClient()<ApiResponse<{ import: StockImport }>>(path(API_ENDPOINTS.stockImports.detail, { id: importId }), { method: 'PUT', body: input });
    return res.data.import;
  },

  async decideStockImport(importId: number, decision: 'approve' | 'reject') {
    const endpoint = decision === 'approve' ? API_ENDPOINTS.stockImports.approve : API_ENDPOINTS.stockImports.reject;
    const res = await useApiClient()<ApiResponse<{ import: StockImport }>>(path(endpoint, { id: importId }), { method: 'PATCH' });
    return res.data.import;
  },

  // ─── Stock adjustments (damaged, lost, counted) ───────
  async getStockAdjustments(params: ListParams & { status?: string; reason?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'adjustments', StockAdjustment>>>(withQuery(API_ENDPOINTS.stockAdjustments.list, params));
    return res.data;
  },

  /** An admin's adjustment is applied at once; an employee's waits for approval. */
  async createStockAdjustment(input: StockAdjustmentInput) {
    const res = await useApiClient()<ApiResponse<{ adjustment: StockAdjustment }>>(API_ENDPOINTS.stockAdjustments.list, { method: 'POST', body: input });
    return res.data.adjustment;
  },

  async decideStockAdjustment(adjustmentId: number, decision: 'approve' | 'reject') {
    const endpoint = decision === 'approve' ? API_ENDPOINTS.stockAdjustments.approve : API_ENDPOINTS.stockAdjustments.reject;
    const res = await useApiClient()<ApiResponse<{ adjustment: StockAdjustment }>>(path(endpoint, { id: adjustmentId }), { method: 'PATCH' });
    return res.data.adjustment;
  },

  // ─── Expenses ─────────────────────────────────────────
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

  // ─── Staff (admin) ────────────────────────────────────
  async getStaff() {
    const res = await useApiClient()<ApiResponse<{ staff: Account[] }>>(API_ENDPOINTS.staff.list);
    return res.data.staff;
  },

  async createStaff(input: { username: string; password: string; role: Role; fullName?: string; phone?: string }) {
    const res = await useApiClient()<ApiResponse<{ user: Account }>>(API_ENDPOINTS.staff.list, { method: 'POST', body: input });
    return res.data.user;
  },

  async updateStaff(userId: number, input: { role?: Role; password?: string; fullName?: string; phone?: string }) {
    const res = await useApiClient()<ApiResponse<{ user: Account }>>(path(API_ENDPOINTS.staff.detail, { id: userId }), { method: 'PUT', body: input });
    return res.data.user;
  },

  /** Admin can ban or unban any account, staff or customer. */
  async setUserActive(userId: number, isActive: boolean) {
    const res = await useApiClient()<ApiResponse<{ user: Account }>>(path(API_ENDPOINTS.users.status, { id: userId }), { method: 'PATCH', body: { isActive } });
    return res.data.user;
  },

  // ─── Audit log ────────────────────────────────────────
  async getAuditLogs(params: ListParams & { entityType?: string; action?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'logs', AuditLog>>>(withQuery(API_ENDPOINTS.auditLogs, params));
    return res.data;
  },
};
