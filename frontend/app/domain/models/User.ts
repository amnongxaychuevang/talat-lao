import type { ProfileAddress } from './Address';

export type Role = 'admin' | 'employee' | 'pack_team' | 'customer';

/** The signed-in account as the auth endpoints return it. */
export interface SessionUser {
  userId: number;
  username: string;
  role: Role;
  fullName: string | null;
}

export interface Account extends ProfileAddress {
  userId: number;
  username: string;
  role: Role;
  isActive: boolean;
  fullName: string | null;
  phone: string | null;
  lastLogin: string | null;
  createdAt: string;
}

/** A customer in the back office list, ranked by what they have bought. */
export interface Customer extends Account {
  /** Regular customer: percent off everything; null = none. */
  discountPercent: number | null;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface RegisterInput {
  username: string;
  password: string;
  fullName?: string;
  phone: string;
  addressDetail: string;
  province: string;
  district: string;
  village?: string;
}

export type ProfileInput = Partial<Omit<RegisterInput, 'username' | 'password'>>;

export const STAFF_ROLES: Role[] = ['admin', 'employee', 'pack_team'];
export const isStaff = (role?: Role | null) => !!role && STAFF_ROLES.includes(role);
