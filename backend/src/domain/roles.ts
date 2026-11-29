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

export type RoleInput = string | null | undefined | { role?: string | null; shopRole?: string | null };

export const effectiveRole = (input?: RoleInput): string | null | undefined => {
  if (!input) return undefined;
  if (typeof input === 'string') return input;
  if (input.role === ROLES.admin) return ROLES.admin;
  if (input.shopRole === 'owner' || input.shopRole === 'manager') return ROLES.admin;
  if (input.shopRole === 'staff') return ROLES.employee;
  if (input.shopRole === 'pack_team') return ROLES.packTeam;
  // Staff rights come from a shop membership: an employee / pack-team account with no active shop
  // (removed, or the shop is suspended) has no back-office rights and acts as a plain customer.
  if (input.role === ROLES.employee || input.role === ROLES.packTeam) return ROLES.customer;
  return input.role;
};

export const isAdmin = (input?: RoleInput) => effectiveRole(input) === ROLES.admin;
export const isSalesDesk = (input?: RoleInput) => SALES_ROLES.includes(effectiveRole(input) as Role);
