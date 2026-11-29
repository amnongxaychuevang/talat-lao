import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { CartLine } from '../../domain/models/Order';
import type { CfReport, Deal, DealInput, DealQuote, LiveInput, LiveSession } from '../../domain/models/Sales';

// Deals, Facebook Lives and the CF numbers.
export const salesRepository = {
  async getDeals() {
    return (await useApiClient()<ApiResponse<{ deals: Deal[] }>>(API_ENDPOINTS.sales.deals)).data.deals;
  },

  async createDeal(input: DealInput) {
    return (await useApiClient()<ApiResponse<{ deal: Deal }>>(API_ENDPOINTS.sales.deals, { method: 'POST', body: input })).data.deal;
  },

  async updateDeal(dealId: number, input: Partial<DealInput>) {
    return (await useApiClient()<ApiResponse<{ deal: Deal }>>(path(API_ENDPOINTS.sales.deal, { id: dealId }), { method: 'PUT', body: input })).data.deal;
  },

  /** Checkout: money off from each shop's deals for this cart, priced by the server. */
  async quoteDeals(items: CartLine[]) {
    return (await useApiClient()<ApiResponse<{ shops: DealQuote[] }>>(API_ENDPOINTS.sales.quote, { method: 'POST', body: { items } })).data.shops;
  },

  async getLives() {
    return (await useApiClient()<ApiResponse<{ lives: LiveSession[] }>>(API_ENDPOINTS.sales.lives)).data.lives;
  },

  async getLive(liveId: number) {
    return (await useApiClient()<ApiResponse<{ live: LiveSession }>>(path(API_ENDPOINTS.sales.live, { id: liveId }))).data.live;
  },

  async createLive(input: LiveInput) {
    return (await useApiClient()<ApiResponse<{ live: LiveSession }>>(API_ENDPOINTS.sales.lives, { method: 'POST', body: input })).data.live;
  },

  async updateLive(liveId: number, input: Partial<LiveInput>) {
    return (await useApiClient()<ApiResponse<{ live: LiveSession }>>(path(API_ENDPOINTS.sales.live, { id: liveId }), { method: 'PUT', body: input })).data.live;
  },

  async setLiveStatus(liveId: number, status: 'live' | 'ended') {
    return (await useApiClient()<ApiResponse<{ live: LiveSession }>>(path(API_ENDPOINTS.sales.liveStatus, { id: liveId }), { method: 'PATCH', body: { status } })).data.live;
  },

  /** Public: a shop's Lives on air now and coming up. */
  async getShopLives(shopId: number) {
    return (await useApiClient()<ApiResponse<{ lives: LiveSession[] }>>(path(API_ENDPOINTS.sales.shopLives, { id: shopId }))).data.lives;
  },

  async getCfReport(range: { from?: string; to?: string } = {}) {
    return (await useApiClient()<ApiResponse<CfReport>>(withQuery(API_ENDPOINTS.sales.cfReport, range))).data;
  },
};
