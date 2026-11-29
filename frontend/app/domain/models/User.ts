import type { PlanState } from './Billing';
import type { ProfileAddress } from './Address';

export type Role = 'admin' | 'employee' | 'pack_team' | 'customer';
export type ShopMemberRole = 'owner' | 'manager' | 'staff' | 'pack_team';

export interface ShopSummary {
  shopId: number;
  name: string;
  nameEn?: string | null;
  slug: string;
  phone: string | null;
  email?: string | null;
  logoUrl: string | null;
  coverUrl?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  houseNo?: string | null;
  locationUrl?: string | null;
  openingHours?: unknown;
  payoutAccount?: unknown;
  commissionRate: number;
  isActive: boolean;
  memberRole: ShopMemberRole;
  /** The shop's trial or paid package (see domain/models/Billing.ts). */
  planEndsAt?: string | null;
  planState?: PlanState;
  planDaysLeft?: number;
  /** For invoices: taxpayer number, and whether prices include VAT. */
  taxId?: string | null;
  vatRegistered?: boolean;
  /** Buyers' stars for the shop (shop list and shop page). */
  rating?: { average: number | null; count: number };
}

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
  /** From "Continue with Google"; order e-mails go here unless the customer types another. */
  email?: string | null;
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
  identifier?: string;
  username?: string;
  password: string;
  fullName?: string;
  email?: string;
  phone?: string;
  addressDetail?: string;
  province?: string;
  district?: string;
  village?: string;
}

export type ProfileInput = Partial<Omit<RegisterInput, 'username' | 'password'>>;

export const STAFF_ROLES: Role[] = ['admin', 'employee', 'pack_team'];
export const isStaff = (role?: Role | null) => !!role && STAFF_ROLES.includes(role);
