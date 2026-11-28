import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse, ListParams, Paged } from './types';
import type { Account, Role } from '../../domain/models/User';
import type { AuditLog } from '../../domain/models/AuditLog';
import type { ErrorLog, ErrorStatusFilter } from '../../domain/models/ErrorLog';

// Admin only: staff accounts, banning any account, and the audit log.
export interface AvailableEmployee {
  employeeId: number;
  fullName: string;
  phone: string | null;
  position: string | null;
}

export interface EmployeeInput {
  fullName: string;
  fullNameEn?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  position?: string | null;
  duty?: string | null;
  baseSalary?: number | null;
  hiredAt?: string | null;
  idCardNo?: string | null;
  bankAccount?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  address?: string | null;
}

export interface EmployeeRecord extends AvailableEmployee {
  fullNameEn?: string | null;
  gender?: string | null;
  email?: string | null;
  duty?: string | null;
  baseSalary?: number | null;
  hiredAt?: string | null;
  idCardNo?: string | null;
  bankAccount?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  address?: string | null;
  isActive: boolean;
  createdAt: string;
  user: { userId: number; username: string; role: Role; isActive: boolean } | null;
}

export const adminRepository = {
  async getEmployees(includeInactive = true) {
    const res = await useApiClient()<ApiResponse<{ employees: EmployeeRecord[] }>>(API_ENDPOINTS.employees.list, { query: { all: includeInactive ? '1' : '0' } });
    return res.data.employees;
  },

  async getAvailableEmployees() {
    const res = await useApiClient()<ApiResponse<{ employees: AvailableEmployee[] }>>(API_ENDPOINTS.employees.available);
    return res.data.employees;
  },

  async createEmployee(input: EmployeeInput) {
    const res = await useApiClient()<ApiResponse<{ employee: EmployeeRecord }>>(API_ENDPOINTS.employees.list, { method: 'POST', body: input });
    return res.data.employee;
  },

  async updateEmployee(employeeId: number, input: Partial<EmployeeInput> & { isActive?: boolean }) {
    const res = await useApiClient()<ApiResponse<{ employee: EmployeeRecord }>>(path(API_ENDPOINTS.employees.detail, { id: employeeId }), { method: 'PUT', body: input });
    return res.data.employee;
  },

  async getStaff() {
    const res = await useApiClient()<ApiResponse<{ staff: Account[] }>>(API_ENDPOINTS.staff.list);
    return res.data.staff;
  },

  async createStaff(input: { username: string; password: string; role: Role; employeeId?: number; fullName?: string; phone?: string }) {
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

  async getErrorLogs(params: ListParams & { status?: ErrorStatusFilter; source?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'errors', ErrorLog>>>(withQuery(API_ENDPOINTS.errorLogs, params));
    return res.data;
  },

  async setErrorResolved(errorId: number, resolved: boolean) {
    const res = await useApiClient()<ApiResponse<{ error: ErrorLog }>>(path(API_ENDPOINTS.errorLogResolve, { id: errorId }), { method: 'PATCH', body: { resolved } });
    return res.data.error;
  },

  async getAuditLogs(params: ListParams & { entityType?: string; action?: string } = {}) {
    const res = await useApiClient()<ApiResponse<Paged<'logs', AuditLog>>>(withQuery(API_ENDPOINTS.auditLogs, params));
    return res.data;
  },
};
