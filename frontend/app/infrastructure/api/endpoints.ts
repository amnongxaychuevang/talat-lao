// Central registry of all API endpoint paths.
// Change a path here once — every caller updates automatically.
export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    google: '/auth/google',
    facebook: '/auth/facebook',
    me: '/auth/me',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    changePassword: '/auth/change-password',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },
  provinces: '/provinces',
  shops: {
    list: '/shops',
    mine: '/shops/my',
    adminOverview: '/shops/admin/overview',
    register: '/shops/register',
    upload: '/shops/upload',
    detail: '/shops/:id',
    bySlug: '/shops/:slug',
    members: '/shops/:id/members',
    memberDetail: '/shops/:id/members/:userId',
  },
  categories: {
    list: '/categories',
    detail: '/categories/:id',
  },
  products: {
    list: '/products',
    groups: '/products/groups',
    reviews: '/products/:id/reviews',
    stockAlert: '/products/:id/stock-alert',
    lookup: '/products/lookup',
    stockCard: '/products/:id/stock-card',
    bestSellers: '/products/best-sellers',
    detail: '/products/:id',
    image: '/products/:id/image',
    family: '/products/:id/family',
    images: '/products/:id/images',
    imageDetail: '/products/:id/images/:imageId',
    stockSummary: '/products/stock-summary',
    brands: '/products/brands',
    expiry: '/products/expiry',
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
    trackDelivery: '/orders/track/delivery',
    trackSlip: '/orders/track/slip',
    trackCancel: '/orders/track/cancel',
    my: '/orders/my',
    pos: '/orders/pos',
    list: '/orders',
    statusCounts: '/orders/status-counts',
    activity: '/orders/activity',
    detail: '/orders/:id',
    status: '/orders/:id/status',
    returns: '/orders/:id/returns',
    codCollected: '/orders/:id/cod-collected',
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
  employees: {
    list: '/employees',
    available: '/employees/available',
    detail: '/employees/:id',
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
  suppliers: { list: '/suppliers', detail: '/suppliers/:id' },
  purchaseOrders: { list: '/purchase-orders', detail: '/purchase-orders/:id', status: '/purchase-orders/:id/status', receive: '/purchase-orders/:id/receive' },
  cart: '/cart',
  loyalty: { rules: '/loyalty/rules', mine: '/loyalty/me', customer: '/loyalty/customers/:id', adjust: '/loyalty/customers/:id/adjust' },
  banners: { showing: '/banners', all: '/banners/all', detail: '/banners/:id' },
  addresses: { list: '/addresses', detail: '/addresses/:id' },
  wishlist: '/wishlist',
  wishlistItem: '/wishlist/:productId',
  reviews: '/reviews',
  review: '/reviews/:id',
  itemReview: '/order-items/:itemId/review',
  errorLogs: '/error-logs',
  errorLogResolve: '/error-logs/:id/resolve',
  settings: {
    pages: '/pages',
    page: '/pages/:slug',
    shop: '/settings/shop',
    shopLogo: '/settings/shop/logo',
    testEmail: '/settings/shop/test-email',
    readiness: '/settings/readiness',
    payment: '/settings/payment',
    paymentQr: '/settings/payment/qr',
  },
  facebook: {
    settings: '/facebook/settings',
    oauthUrl: '/facebook/oauth/url',
    oauthPages: '/facebook/oauth/pages',
    oauthConnect: '/facebook/oauth/connect',
    disconnect: '/facebook/disconnect',
    testReply: '/facebook/test-reply',
  },
  live: {
    stream: '/live',
    track: '/live/track',
  },
  push: {
    key: '/push/key',
    subscribe: '/push/subscribe',
    unsubscribe: '/push/unsubscribe',
  },
  chat: {
    session: '/chat/session',
    upload: '/chat/upload',
    messages: '/chat/messages',
    read: '/chat/read',
    conversations: '/chat/conversations',
    conversation: '/chat/conversations/:id',
    staffMessages: '/chat/conversations/:id/messages',
    staffRead: '/chat/conversations/:id/read',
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
