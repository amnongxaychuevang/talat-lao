import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams } from './types';
import type { LoyaltyAccount, LoyaltyRules } from '../../domain/models/Loyalty';

export const loyaltyRepository = {
  /** Public: whether points are on and how they work. */
  async getRules() {
    const res = await useApiClient()<ApiResponse<{ rules: LoyaltyRules }>>(API_ENDPOINTS.loyalty.rules);
    return res.data.rules;
  },

  async saveRules(rules: Partial<LoyaltyRules>) {
    const res = await useApiClient()<ApiResponse<{ rules: LoyaltyRules }>>(API_ENDPOINTS.loyalty.rules, { method: 'PUT', body: rules });
    return res.data.rules;
  },

  /** Customer: own balance and history. */
  async getMine(params: ListParams = {}) {
    const res = await useApiClient()<ApiResponse<LoyaltyAccount>>(withQuery(API_ENDPOINTS.loyalty.mine, params));
    return res.data;
  },

  /** Staff: a customer's balance and history. */
  async getCustomer(customerId: number, params: ListParams = {}) {
    const res = await useApiClient()<ApiResponse<LoyaltyAccount>>(withQuery(path(API_ENDPOINTS.loyalty.customer, { id: customerId }), params));
    return res.data;
  },

  /** Admin: add (+) or take (−) points by hand, with a reason. */
  async adjust(customerId: number, points: number, note: string) {
    const res = await useApiClient()<ApiResponse<{ balance: number }>>(path(API_ENDPOINTS.loyalty.adjust, { id: customerId }), { method: 'POST', body: { points, note } });
    return res.data.balance;
  },
};
