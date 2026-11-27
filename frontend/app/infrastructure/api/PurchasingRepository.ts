import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { PurchaseOrder, PurchaseOrderInput, Supplier, SupplierInput } from '../../domain/models/Purchasing';

// Suppliers and purchase orders (receiving a PO writes a receiving bill on the server).
export const purchasingRepository = {
  async getSuppliers(params: { search?: string; all?: boolean } = {}) {
    const res = await useApiClient()<ApiResponse<{ suppliers: Supplier[] }>>(withQuery(API_ENDPOINTS.suppliers.list, { search: params.search || undefined, all: params.all ? '1' : undefined }));
    return res.data.suppliers;
  },

  async createSupplier(input: SupplierInput) {
    const res = await useApiClient()<ApiResponse<{ supplier: Supplier }>>(API_ENDPOINTS.suppliers.list, { method: 'POST', body: input });
    return res.data.supplier;
  },

  async updateSupplier(supplierId: number, input: SupplierInput) {
    const res = await useApiClient()<ApiResponse<{ supplier: Supplier }>>(path(API_ENDPOINTS.suppliers.detail, { id: supplierId }), { method: 'PUT', body: input });
    return res.data.supplier;
  },

  async getPurchaseOrders(params: ListParams & { status?: string; supplierId?: number } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'orders', PurchaseOrder>>>(withQuery(API_ENDPOINTS.purchaseOrders.list, params));
    return res.data;
  },

  async getPurchaseOrder(poId: number) {
    const res = await useApiClient()<ApiResponse<{ order: PurchaseOrder }>>(path(API_ENDPOINTS.purchaseOrders.detail, { id: poId }));
    return res.data.order;
  },

  async createPurchaseOrder(input: PurchaseOrderInput) {
    const res = await useApiClient()<ApiResponse<{ order: PurchaseOrder }>>(API_ENDPOINTS.purchaseOrders.list, { method: 'POST', body: input });
    return res.data.order;
  },

  async updatePurchaseOrder(poId: number, input: Partial<PurchaseOrderInput>) {
    const res = await useApiClient()<ApiResponse<{ order: PurchaseOrder }>>(path(API_ENDPOINTS.purchaseOrders.detail, { id: poId }), { method: 'PUT', body: input });
    return res.data.order;
  },

  async setPurchaseOrderStatus(poId: number, status: 'sent' | 'cancelled') {
    const res = await useApiClient()<ApiResponse<{ order: PurchaseOrder }>>(path(API_ENDPOINTS.purchaseOrders.status, { id: poId }), { method: 'PATCH', body: { status } });
    return res.data.order;
  },

  /** Goods arrived: writes the receiving bill (waits for approval). */
  async receivePurchaseOrder(poId: number) {
    const res = await useApiClient()<ApiResponse<{ order: PurchaseOrder; importId: number; importNo: string }>>(path(API_ENDPOINTS.purchaseOrders.receive, { id: poId }), { method: 'POST' });
    return res.data;
  },
};
