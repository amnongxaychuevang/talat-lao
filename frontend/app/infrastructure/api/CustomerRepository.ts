import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Customer, ProfileInput } from '../../domain/models/User';
import type { CustomerProductPrice, PriceTier } from '../../domain/models/Catalog';

// Customer accounts and their own step prices.
export const customerRepository = {
  async getCustomers(params: ListParams & { status?: 'active' | 'banned' } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'customers', Customer>>>(withQuery(API_ENDPOINTS.customers.list, params));
    return res.data;
  },

  async getCustomer(customerId: number) {
    const res = await useApiClient()<ApiResponse<{ customer: Customer }>>(path(API_ENDPOINTS.customers.detail, { id: customerId }));
    return res.data.customer;
  },

  async updateCustomer(customerId: number, input: ProfileInput & { password?: string; discountPercent?: number | null }) {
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
    const res = await useApiClient()<ApiResponse<{ products: CustomerProductPrice[]; discountPercent: number | null }>>(withQuery(path(API_ENDPOINTS.customers.prices, { id: customerId }), params));
    return res.data.products;
  },

  /** The customer's step prices for every product and their percent off everything (for the POS). */
  async getCustomerPricing(customerId: number) {
    const res = await useApiClient()<ApiResponse<{ products: CustomerProductPrice[]; discountPercent: number | null }>>(path(API_ENDPOINTS.customers.prices, { id: customerId }));
    return res.data;
  },

  /** Replaces one product's steps for this customer; an empty list goes back to the shop price. */
  async setCustomerPrice(customerId: number, productId: number, tiers: PriceTier[]) {
    const res = await useApiClient()<ApiResponse<{ productId: number; tiers: PriceTier[] }>>(
      path(API_ENDPOINTS.customers.productPrice, { id: customerId, productId }),
      { method: 'PUT', body: { tiers } },
    );
    return res.data.tiers;
  },
};
