import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Account, Role } from '../../domain/models/User';
import type { AuditLog } from '../../domain/models/AuditLog';

// Admin only: staff accounts, banning any account, and the audit log.
export const adminRepository = {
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

  async getAuditLogs(params: ListParams & { entityType?: string; action?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'logs', AuditLog>>>(withQuery(API_ENDPOINTS.auditLogs, params));
    return res.data;
  },
};
