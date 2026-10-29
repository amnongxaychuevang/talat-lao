export const ROLES = {
  admin: 'admin',
  employee: 'employee',
  packTeam: 'pack_team',
  customer: 'customer',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const STAFF_ROLES: Role[] = [ROLES.admin, ROLES.employee, ROLES.packTeam];
// Sales desk: may see bills, prices and stock (never cost).
export const SALES_ROLES: Role[] = [ROLES.admin, ROLES.employee];

export const isAdmin = (role?: string | null) => role === ROLES.admin;
export const isSalesDesk = (role?: string | null) => SALES_ROLES.includes(role as Role);
