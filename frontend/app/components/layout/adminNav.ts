// The back office navigation and the roles each page is for. The layout shows
// only the entries the signed-in role may use, and the route middleware uses the
// same table to keep people out of other pages. The server checks every request
// regardless; this keeps the UI honest about it.
import type { Role } from '../../domain/models/User';

export interface AdminNavItem {
  to: string;
  key: string;
  icon: string;
  roles: Role[];
}

export interface AdminNavSection {
  key: string;
  collapsible?: boolean;
  items: AdminNavItem[];
}

const SALES: Role[] = ['admin', 'employee'];
const ADMIN: Role[] = ['admin'];

export const ADMIN_NAV: AdminNavSection[] = [
  { key: 'overview', items: [
    { to: '/admin', key: 'nav.dashboard', icon: 'dashboard', roles: SALES },
  ] },
  { key: 'sales', items: [
    { to: '/admin/orders', key: 'nav.orders', icon: 'receipt', roles: SALES },
    { to: '/admin/pos', key: 'nav.pos', icon: 'cart', roles: SALES },
    { to: '/admin/coupons', key: 'nav.coupons', icon: 'tag', roles: ADMIN },
    { to: '/admin/pack', key: 'nav.pack', icon: 'box', roles: ['admin', 'pack_team'] },
  ] },
  { key: 'catalogue', items: [
    { to: '/admin/products', key: 'nav.products', icon: 'tag', roles: SALES },
    { to: '/admin/categories', key: 'nav.categories', icon: 'folder', roles: SALES },
    { to: '/admin/stock-imports', key: 'nav.stockImports', icon: 'truck', roles: SALES },
    { to: '/admin/stock-adjustments', key: 'nav.stockAdjustments', icon: 'alert', roles: SALES },
  ] },
  { key: 'people', items: [
    { to: '/admin/customers', key: 'nav.customers', icon: 'users', roles: SALES },
  ] },
  { key: 'money', items: [
    { to: '/admin/expenses', key: 'nav.expenses', icon: 'wallet', roles: SALES },
    { to: '/admin/reports', key: 'nav.reports', icon: 'chart', roles: ADMIN },
    { to: '/admin/cash', key: 'nav.cash', icon: 'bank', roles: ADMIN },
  ] },
  { key: 'system', collapsible: true, items: [
    { to: '/admin/staff', key: 'nav.staff', icon: 'shield', roles: ADMIN },
    { to: '/admin/settings/payment', key: 'nav.payment', icon: 'bank', roles: ADMIN },
    { to: '/admin/shipping', key: 'nav.shipping', icon: 'truck', roles: ADMIN },
    { to: '/admin/audit-logs', key: 'nav.auditLogs', icon: 'list', roles: ADMIN },
  ] },
];

// Back office pages that are not menu entries.
const EXTRA_PAGES: { to: string; roles: Role[] }[] = [
  { to: '/admin/profile', roles: ['admin', 'employee', 'pack_team'] },
];

export const canOpen = (role: Role | null | undefined, roles: Role[]) => !!role && roles.includes(role);

/** The roles a path is for: the most specific page whose path it falls under. */
export function rolesForPath(path: string): Role[] | null {
  const pages = [...ADMIN_NAV.flatMap((s) => s.items), ...EXTRA_PAGES];
  const match = pages
    .filter((p) => path === p.to || path.startsWith(p.to + '/'))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return match?.roles ?? null;
}

/** Where to send someone who opened a page they cannot use: their first allowed page. */
export function firstAllowedAdminPath(role: Role | null | undefined): string | null {
  return ADMIN_NAV.flatMap((s) => s.items).find((i) => canOpen(role, i.roles))?.to ?? null;
}
