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
  shopOnly?: boolean;
}

export type AdminFeature = 'expiry';

export interface AdminNavSection {
  key: string;
  icon?: string;
  hideHeader?: boolean;
  collapsible?: boolean;
  items: AdminNavItem[];
}

const SALES: Role[] = ['admin', 'employee'];
const ADMIN: Role[] = ['admin'];

// Daily work first (sell → stock → customers → money → reports), then master data,
// users and their roles, and the shop's settings.
// Every section and entry has its own icon so the menu reads at a glance.
export const ADMIN_NAV: AdminNavSection[] = [
  { key: 'overview', hideHeader: true, items: [
    { to: '/admin', key: 'nav.dashboard', icon: 'dashboard', roles: SALES },
    { to: '/admin/shops', key: 'nav.shops', icon: 'store', roles: ADMIN, platformOnly: true },
    { to: '/admin/subscriptions', key: 'nav.subscriptions', icon: 'credit-card', roles: ADMIN, platformOnly: true },
    { to: '/admin/kyc', key: 'nav.kyc', icon: 'shield', roles: ADMIN, platformOnly: true },
    { to: '/admin/product-reports', key: 'nav.product_reports', icon: 'flag', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'sales', icon: 'cart', collapsible: true, items: [
    { to: '/admin/orders', key: 'nav.orders', icon: 'receipt', roles: SALES, shopOnly: true },
    { to: '/admin/pos', key: 'nav.pos', icon: 'cart', roles: SALES, shopOnly: true },
    { to: '/admin/pack', key: 'nav.pack', icon: 'box', roles: ['admin', 'pack_team'], shopOnly: true },
  ] },
  { key: 'stock', icon: 'box', collapsible: true, items: [
    { to: '/admin/purchase-orders', key: 'nav.purchase_orders', icon: 'receipt', roles: SALES, shopOnly: true },
    { to: '/admin/stock-imports', key: 'nav.stockImports', icon: 'inbox-in', roles: SALES, shopOnly: true },
    { to: '/admin/stock-adjustments', key: 'nav.stockAdjustments', icon: 'adjustments', roles: SALES, shopOnly: true },
  ] },
  { key: 'people', icon: 'users', collapsible: true, items: [
    { to: '/admin/customers', key: 'nav.customers', icon: 'users', roles: SALES },
    { to: '/admin/chat', key: 'nav.chat', icon: 'chat', roles: SALES, shopOnly: true },
    { to: '/admin/questions', key: 'nav.questions', icon: 'chat', roles: SALES, shopOnly: true },
    { to: '/admin/disputes', key: 'nav.disputes', icon: 'flag', roles: SALES },
    { to: '/admin/shop-reviews', key: 'nav.shop_reviews', icon: 'star', roles: ADMIN },
    { to: '/admin/reviews', key: 'nav.reviews', icon: 'star', roles: ADMIN },
    { to: '/admin/coupons', key: 'nav.coupons', icon: 'ticket', roles: ADMIN, shopOnly: true },
    { to: '/admin/deals', key: 'nav.deals', icon: 'tag', roles: ADMIN, shopOnly: true },
    { to: '/admin/lives', key: 'nav.lives', icon: 'monitor', roles: ADMIN, shopOnly: true },
  ] },
  { key: 'money', icon: 'wallet', collapsible: true, items: [
    { to: '/admin/expenses', key: 'nav.expenses', icon: 'wallet', roles: SALES, shopOnly: true },
    { to: '/admin/cash', key: 'nav.cash', icon: 'bank', roles: ADMIN, shopOnly: true },
  ] },
  { key: 'masterData', icon: 'folder', collapsible: true, items: [
    { to: '/admin/products', key: 'nav.products', icon: 'tag', roles: SALES, shopOnly: true },
    { to: '/admin/categories', key: 'nav.categories', icon: 'folder', roles: ADMIN, platformOnly: true },
    { to: '/admin/suppliers', key: 'nav.suppliers', icon: 'users', roles: SALES, shopOnly: true },
    { to: '/admin/employees', key: 'nav.employees', icon: 'user', roles: ADMIN, shopOnly: true },
    { to: '/admin/banners', key: 'nav.banners', icon: 'image', roles: ADMIN, platformOnly: true },
    { to: '/admin/shipping', key: 'nav.shipping', icon: 'truck', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'users', icon: 'shield', collapsible: true, items: [
    { to: '/admin/staff', key: 'nav.staff', icon: 'user', roles: ADMIN, platformOnly: true },
    { to: '/admin/roles', key: 'nav.roles', icon: 'shield', roles: ADMIN, platformOnly: true },
    { to: '/admin/audit-logs', key: 'nav.auditLogs', icon: 'list', roles: ADMIN, platformOnly: true },
    { to: '/admin/security-log', key: 'nav.security_log', icon: 'key', roles: ADMIN, platformOnly: true },
    { to: '/admin/error-logs', key: 'nav.error_logs', icon: 'alert', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'system', icon: 'adjustments', collapsible: true, items: [
    { to: '/admin/settings/readiness', key: 'nav.readiness', icon: 'check', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/shop', key: 'nav.shop_profile', icon: 'home', roles: ADMIN },
    { to: '/admin/settings/pages', key: 'nav.info_pages', icon: 'edit', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/payment', key: 'nav.payment', icon: 'credit-card', roles: ADMIN, shopOnly: true },
    { to: '/admin/billing', key: 'nav.billing', icon: 'ticket', roles: ADMIN, shopOnly: true },
    { to: '/admin/settings/billing', key: 'nav.billing_settings', icon: 'wallet', roles: ADMIN, platformOnly: true },
    { to: '/admin/settings/facebook', key: 'nav.facebook_ai', icon: 'chat', roles: ADMIN, shopOnly: true },
    { to: '/admin/settings/loyalty', key: 'nav.loyalty', icon: 'star', roles: ADMIN, platformOnly: true },
  ] },
  { key: 'reports', icon: 'chart', collapsible: true, items: [
    { to: '/admin/reports?tab=summary', key: 'report.tab_summary', icon: 'chart', roles: ADMIN },
    { to: '/admin/reports?tab=daily', key: 'report.tab_daily', icon: 'clock', roles: ADMIN },
    { to: '/admin/reports?tab=products', key: 'report.tab_products', icon: 'star', roles: ADMIN },
    { to: '/admin/reports?tab=stock', key: 'report.tab_stock', icon: 'box', roles: ADMIN, shopOnly: true },
    { to: '/admin/reports?tab=expenses', key: 'report.tab_expenses', icon: 'wallet', roles: ADMIN, shopOnly: true },
    { to: '/admin/stock-card', key: 'nav.stock_card', icon: 'list', roles: SALES, shopOnly: true },
    { to: '/admin/expiry', key: 'nav.expiry', icon: 'alert', roles: SALES, feature: 'expiry', shopOnly: true },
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

const stripQuery = (u: string) => u.split('?')[0]!;

/** The roles a path is for: the most specific page whose path it falls under. */
export function rolesForPath(path: string): Role[] | null {
  const cleanPath = stripQuery(path);
  const pages = [...ADMIN_NAV.flatMap((s) => s.items), ...EXTRA_PAGES];
  const match = pages
    .map((p) => ({ ...p, cleanTo: stripQuery(p.to) }))
    .filter((p) => cleanPath === p.cleanTo || cleanPath.startsWith(p.cleanTo + '/'))
    .sort((a, b) => b.cleanTo.length - a.cleanTo.length)[0];
  return match?.roles ?? null;
}

export function isPlatformOnlyPath(path: string): boolean {
  const cleanPath = stripQuery(path);
  const matches = ADMIN_NAV.flatMap((s) => s.items)
    .map((p) => ({ ...p, cleanTo: stripQuery(p.to) }))
    .filter((p) => cleanPath === p.cleanTo || cleanPath.startsWith(p.cleanTo + '/'));
  if (!matches.length) return false;
  const maxLen = Math.max(...matches.map((m) => m.cleanTo.length));
  const best = matches.filter((m) => m.cleanTo.length === maxLen);
  return best.every((m) => !!m.platformOnly);
}

export function isShopOnlyPath(path: string, fullPath?: string): boolean {
  if (fullPath) {
    const exact = ADMIN_NAV.flatMap((s) => s.items).find((p) => p.to === fullPath || fullPath.startsWith(p.to + '&'));
    if (exact) return !!exact.shopOnly;
  }
  const cleanPath = stripQuery(path);
  const matches = ADMIN_NAV.flatMap((s) => s.items)
    .map((p) => ({ ...p, cleanTo: stripQuery(p.to) }))
    .filter((p) => cleanPath === p.cleanTo || cleanPath.startsWith(p.cleanTo + '/'));
  if (!matches.length) return false;
  const maxLen = Math.max(...matches.map((m) => m.cleanTo.length));
  const best = matches.filter((m) => m.cleanTo.length === maxLen);
  return best.every((m) => !!m.shopOnly);
}

/** Where to send someone who opened a page they cannot use: their first allowed page. */
export function firstAllowedAdminPath(role: Role | null | undefined): string | null {
  return ADMIN_NAV.flatMap((s) => s.items).find((i) => canOpen(role, i.roles))?.to ?? null;
}
