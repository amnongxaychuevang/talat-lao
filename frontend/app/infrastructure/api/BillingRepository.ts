import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type {
  BillingSettings, ShopPlan, ShopPlanInput, ShopPlanStatus, ShopSubscription, SubscriptionPage, SubscriptionStatus,
} from '../../domain/models/Billing';

type SettingsResponse = ApiResponse<{ settings: BillingSettings }>;
type SubscriptionResponse = ApiResponse<{ subscription: ShopSubscription }>;

// Shop packages: what a shop pays the marketplace to stay open.
export const billingRepository = {
  // ─── The platform's account (shops pay into it) ───────
  async getSettings() {
    return (await useApiClient()<SettingsResponse>(API_ENDPOINTS.billing.settings)).data.settings;
  },

  async saveSettings(input: Partial<BillingSettings>) {
    return (await useApiClient()<SettingsResponse>(API_ENDPOINTS.billing.settings, { method: 'PUT', body: input })).data.settings;
  },

  async uploadQr(file: File) {
    const form = new FormData();
    form.append('image', file);
    return (await useApiClient()<SettingsResponse>(API_ENDPOINTS.billing.settingsQr, { method: 'POST', body: form })).data.settings;
  },

  async removeQr() {
    return (await useApiClient()<SettingsResponse>(API_ENDPOINTS.billing.settingsQr, { method: 'DELETE' })).data.settings;
  },

  // ─── Packages ─────────────────────────────────────────
  /** `all`: the platform admin also sees switched-off packages. */
  async getPlans(all = false) {
    const res = await useApiClient()<ApiResponse<{ plans: ShopPlan[] }>>(withQuery(API_ENDPOINTS.billing.plans, { all: all ? 1 : undefined }));
    return res.data.plans;
  },

  async createPlan(input: ShopPlanInput) {
    return (await useApiClient()<ApiResponse<{ plan: ShopPlan }>>(API_ENDPOINTS.billing.plans, { method: 'POST', body: input })).data.plan;
  },

  async updatePlan(planId: number, input: Partial<ShopPlanInput>) {
    return (await useApiClient()<ApiResponse<{ plan: ShopPlan }>>(path(API_ENDPOINTS.billing.plan, { id: planId }), { method: 'PUT', body: input })).data.plan;
  },

  // ─── The shop's own plan ──────────────────────────────
  async getMine(page = 1) {
    const res = await useApiClient()<ApiResponse<SubscriptionPage & { plan: ShopPlanStatus }>>(withQuery(API_ENDPOINTS.billing.mine, { page }));
    return res.data;
  },

  async pay(planId: number, slip: File, note?: string) {
    const form = new FormData();
    form.append('slip', slip);
    form.append('planId', String(planId));
    if (note) form.append('note', note);
    return (await useApiClient()<SubscriptionResponse>(API_ENDPOINTS.billing.pay, { method: 'POST', body: form })).data.subscription;
  },

  async getSlipObjectUrl(subscriptionId: number) {
    const blob = await useApiClient()<Blob>(path(API_ENDPOINTS.billing.slip, { id: subscriptionId }), { responseType: 'blob' });
    return URL.createObjectURL(blob);
  },

  // ─── Platform admin ───────────────────────────────────
  async getSubscriptions(q: { status?: SubscriptionStatus | ''; shop?: number; page?: number } = {}) {
    const res = await useApiClient()<ApiResponse<SubscriptionPage & { pending: number; incomeThisMonth: number }>>(
      withQuery(API_ENDPOINTS.billing.subscriptions, { status: q.status || undefined, shop: q.shop, page: q.page ?? 1 }),
    );
    return res.data;
  },

  async approve(subscriptionId: number) {
    return (await useApiClient()<SubscriptionResponse>(path(API_ENDPOINTS.billing.approve, { id: subscriptionId }), { method: 'PATCH' })).data.subscription;
  },

  async reject(subscriptionId: number, reason: string) {
    return (await useApiClient()<SubscriptionResponse>(path(API_ENDPOINTS.billing.reject, { id: subscriptionId }), { method: 'PATCH', body: { reason } })).data.subscription;
  },

  /** Free time by hand: months or days. */
  async grant(shopId: number, input: { months?: number; days?: number; note?: string }) {
    return (await useApiClient()<SubscriptionResponse>(path(API_ENDPOINTS.billing.grant, { id: shopId }), { method: 'POST', body: input })).data.subscription;
  },
};
