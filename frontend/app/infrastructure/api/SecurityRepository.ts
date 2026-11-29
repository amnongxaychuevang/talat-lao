import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { SecurityOverview, SignInEventRow, TwoFactorSetup } from '../../domain/models/Security';

// The signed-in account's devices, sign-in history and two-step sign-in; platform admin's sign-in log.
export const securityRepository = {
  async getOverview() {
    return (await useApiClient()<ApiResponse<SecurityOverview>>(API_ENDPOINTS.security.overview)).data;
  },

  async signOutDevice(sessionId: string) {
    await useApiClient()(path(API_ENDPOINTS.security.session, { sessionId }), { method: 'DELETE' });
  },

  async signOutOtherDevices() {
    return (await useApiClient()<ApiResponse<{ count: number }>>(API_ENDPOINTS.security.revokeOthers, { method: 'POST' })).data.count;
  },

  async startTwoFactor() {
    return (await useApiClient()<ApiResponse<TwoFactorSetup>>(API_ENDPOINTS.security.setup, { method: 'POST' })).data;
  },

  /** The first code from the app; the answer holds the recovery codes, shown this once. */
  async enableTwoFactor(code: string) {
    return (await useApiClient()<ApiResponse<{ recoveryCodes: string[] }>>(API_ENDPOINTS.security.enable, { method: 'POST', body: { code } })).data.recoveryCodes;
  },

  async disableTwoFactor(password: string, code: string) {
    await useApiClient()(API_ENDPOINTS.security.disable, { method: 'POST', body: { password, code } });
  },

  async newRecoveryCodes(code: string) {
    return (await useApiClient()<ApiResponse<{ recoveryCodes: string[] }>>(API_ENDPOINTS.security.recoveryCodes, { method: 'POST', body: { code } })).data.recoveryCodes;
  },

  // ─── Platform admin ───────────────────────────────────
  async resetTwoFactor(userId: number) {
    await useApiClient()(path(API_ENDPOINTS.security.resetUser, { id: userId }), { method: 'POST' });
  },

  async getSignIns(q: { search?: string; result?: 'success' | 'failed' | ''; page?: number; limit?: number } = {}) {
    const res = await useApiClient()<ApiResponse<{ events: SignInEventRow[]; total: number; page: number; limit: number }>>(
      withQuery(API_ENDPOINTS.security.logins, { search: q.search || undefined, result: q.result || undefined, page: q.page ?? 1, limit: q.limit }),
    );
    return res.data;
  },
};
