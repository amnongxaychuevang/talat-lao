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
  /** Shown only when the shop uses this option (e.g. some product tracks expiry dates). */
  feature?: AdminFeature;
  platformOnly?: boolean;
}

export type AdminFeature = 'expiry';

export interface AdminNavSection {
  key: string;
  collapsible?: boolean;
  items: AdminNavItem[];
}

const SALES: Role[] = ['admin', 'employee'];
const ADMIN: Role[] = ['admin'];

// Daily work first (sell → stock → customers → money), then the things set up once and changed
// rarely: master data, users and their roles, and the shop's settings (the last two fold away).
// Every entry has its own icon so the menu reads at a glance.
export const ADMIN_NAV: AdminNavSection[] = [
  { key: 'overview', items: [
    { to: '/admin', key: 'nav.dashboard', icon: 'dashboard', roles: SALES },
  ] },
  { key: 'sales', items: [
    { to: '/admin/orders', key: 'nav.orders', icon: 'receipt', roles: SALES },
    { to: '/admin/pos', key: 'nav.pos', icon: 'cart', roles: SALES },
    { to: '/admin/pack', key: 'nav.pack', icon: 'box', roles: ['admin', 'pack_team'] },
  ] },
  { key: 'stock', items: [
    { to: '/admin/purchase-orders', key: 'nav.purchase_orders', icon: 'receipt', roles: SALES },
    { to: '/admin/stock-imports', key: 'nav.stockImports', icon: 'inbox-in', roles: SALES },
    { to: '/admin/stock-adjustments', key: 'nav.stockAdjustments', icon: 'adjustments', roles: SALES },
    { to: '/admin/stock-card', key: 'nav.stock_card', icon: 'list', roles: SALES },
    { to: '/admin/expiry', key: 'nav.expiry', icon: 'clock', roles: SALES, feature: 'expiry' },
  ] },
  { key: 'people', items: [
    { to: '/admin/customers', key: 'nav.customers', icon: 'users', roles: SALES },
    { to: '/admin/chat', key: 'nav.chat', icon: 'chat', roles: SALES },
    { to: '/admin/reviews', key: 'nav.reviews', icon: 'star', roles: ADMIN },
    { to: '/admin/coupons', key: 'nav.coupons', icon: 'ticket', roles: ADMIN },
    { to: '/admin/banners', key: 'nav.banners', icon: 'image', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'money', items: [
    { to: '/admin/expenses', key: 'nav.expenses', icon: 'wallet', roles: SALES },
    { to: '/admin/cash', key: 'nav.cash', icon: 'bank', roles: ADMIN },
    { to: '/admin/reports', key: 'nav.reports', icon: 'chart', roles: ADMIN },
  ] },
  { key: 'masterData', items: [
    { to: '/admin/products', key: 'nav.products', icon: 'tag', roles: SALES },
    { to: '/admin/categories', key: 'nav.categories', icon: 'folder', roles: SALES },
    { to: '/admin/suppliers', key: 'nav.suppliers', icon: 'users', roles: SALES },
    { to: '/admin/shipping', key: 'nav.shipping', icon: 'truck', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'users', collapsible: true, items: [
    { to: '/admin/employees', key: 'nav.employees', icon: 'users', roles: ADMIN },
    { to: '/admin/staff', key: 'nav.staff', icon: 'user', roles: ADMIN, platformOnly: true },
    { to: '/admin/roles', key: 'nav.roles', icon: 'shield', roles: ADMIN, platformOnly: true },
    { to: '/admin/audit-logs', key: 'nav.auditLogs', icon: 'list', roles: ADMIN, platformOnly: true },
    { to: '/admin/error-logs', key: 'nav.error_logs', icon: 'alert', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'system', collapsible: true, items: [
    { to: '/admin/shops', key: 'nav.shops', icon: 'home', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/readiness', key: 'nav.readiness', icon: 'check', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/shop', key: 'nav.shop_profile', icon: 'home', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/pages', key: 'nav.info_pages', icon: 'edit', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/payment', key: 'nav.payment', icon: 'credit-card', roles: ADMIN },
    { to: '/admin/settings/facebook', key: 'nav.facebook_ai', icon: 'chat', roles: ADMIN },
    { to: '/admin/settings/loyalty', key: 'nav.loyalty', icon: 'star', roles: ADMIN, platformOnly: true },
  ] },
];

// Back office pages that are not menu entries.
const EXTRA_PAGES: { to: string; roles: Role[] }[] = [
  { to: '/admin/profile', roles: ['admin', 'employee', 'pack_team'] },
  // The 80mm receipt opens in its own tab, outside the menu.
  { to: '/admin/receipt', roles: SALES },
  { to: '/admin/po-print', roles: SALES },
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

export function isPlatformOnlyPath(path: string): boolean {
  const match = ADMIN_NAV.flatMap((s) => s.items)
    .filter((p) => path === p.to || path.startsWith(p.to + '/'))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return !!match?.platformOnly;
}

/** Where to send someone who opened a page they cannot use: their first allowed page. */
export function firstAllowedAdminPath(role: Role | null | undefined): string | null {
  return ADMIN_NAV.flatMap((s) => s.items).find((i) => canOpen(role, i.roles))?.to ?? null;
}
