// Central registry of all API endpoint paths.
// Change a path here once — every caller updates automatically.
export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    me: '/auth/me',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    changePassword: '/auth/change-password',
  },
  provinces: '/provinces',
  categories: {
    list: '/categories',
    detail: '/categories/:id',
  },
  products: {
    list: '/products',
    groups: '/products/groups',
    bestSellers: '/products/best-sellers',
    detail: '/products/:id',
    image: '/products/:id/image',
    family: '/products/:id/family',
    images: '/products/:id/images',
    imageDetail: '/products/:id/images/:imageId',
    stockSummary: '/products/stock-summary',
  },
  coupons: {
    list: '/coupons',
    detail: '/coupons/:id',
    check: '/coupons/check',
  },
  shipping: {
    list: '/shipping-rates',
    quote: '/shipping-rates/quote',
    detail: '/shipping-rates/:courier',
  },
  orders: {
    create: '/orders',
    track: '/orders/track',
    trackSlip: '/orders/track/slip',
    trackCancel: '/orders/track/cancel',
    my: '/orders/my',
    pos: '/orders/pos',
    list: '/orders',
    statusCounts: '/orders/status-counts',
    activity: '/orders/activity',
    detail: '/orders/:id',
    status: '/orders/:id/status',
    slip: '/orders/:id/slip',
    cancel: '/orders/:id/cancel',
    slipReject: '/orders/:id/slip/reject',
  },
  stockImports: {
    list: '/stock-imports',
    detail: '/stock-imports/:id',
    approve: '/stock-imports/:id/approve',
    reject: '/stock-imports/:id/reject',
  },
  stockAdjustments: {
    list: '/stock-adjustments',
    approve: '/stock-adjustments/:id/approve',
    reject: '/stock-adjustments/:id/reject',
  },
  expenses: {
    list: '/expenses',
    approve: '/expenses/:id/approve',
    reject: '/expenses/:id/reject',
  },
  customers: {
    list: '/customers',
    detail: '/customers/:id',
    status: '/customers/:id/status',
    prices: '/customers/:id/prices',
    productPrice: '/customers/:id/prices/:productId',
  },
  staff: {
    list: '/staff',
    detail: '/staff/:id',
  },
  users: {
    status: '/users/:id/status',
  },
  reports: {
    dashboard: '/reports/dashboard',
    summary: '/reports/summary',
    daily: '/reports/daily',
    topProducts: '/reports/top-products',
    stock: '/reports/stock',
    expenses: '/reports/expenses',
    cash: '/reports/cash',
    cashAdjustments: '/reports/cash/adjustments',
    cashAdjustment: '/reports/cash/adjustments/:id',
  },
  auditLogs: '/audit-logs',
  settings: {
    payment: '/settings/payment',
    paymentQr: '/settings/payment/qr',
  },
} as const;

/** Fills `:name` placeholders: path(API_ENDPOINTS.orders.detail, { id: 5 }) → "/orders/5". */
export function path(template: string, params: Record<string, string | number>) {
  return template.replace(/:(\w+)/g, (_, key) => encodeURIComponent(String(params[key])));
}

/** Appends the non-empty values as a query string. */
export function withQuery(url: string, params: Record<string, string | number | boolean | null | undefined> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${url}?${qs}` : url;
}
