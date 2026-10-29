import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { StockAdjustment, StockAdjustmentInput, StockImport, StockImportInput } from '../../domain/models/Stock';

// Receiving bills and stock adjustments; both wait for an admin before stock moves.
export const stockRepository = {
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
};
