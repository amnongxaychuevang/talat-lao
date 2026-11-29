import orderEventHub from '../../infrastructure/realtime/OrderEventHub';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';

// Shared bits for controllers: paging, ids and the audit trail.

export const pageParams = (query: any, defaultLimit = 20) => ({
  search: String(query.search || '').trim(),
  page: Math.max(1, parseInt(String(query.page), 10) || 1),
  limit: Math.min(200, Math.max(1, parseInt(String(query.limit), 10) || defaultLimit)),
});

export const idParam = (value: unknown) => {
  const n = parseInt(String(value), 10);
  if (!Number.isInteger(n) || n <= 0) throw Object.assign(new Error('Invalid id'), { statusCode: 400 });
  return n;
};

export const viewer = (req: any) => ({ userId: req.user?.userId, role: req.user?.role, shopId: req.user?.shopId, shopRole: req.user?.shopRole });

/**
 * The shop a back-office request is limited to. Only the platform admin may get undefined (= every shop);
 * anyone else without a shop is refused, so a missing shop can never widen a query to all shops.
 */
export const shopIdOf = (req: any): number | undefined => {
  if (typeof req.user?.shopId === 'number' && req.user.shopId > 0) return req.user.shopId;
  if (req.user?.role === 'admin') return undefined;
  throw Object.assign(new Error('No active shop selected'), { statusCode: 403 });
};

/** The caller's role in one given shop (platform admin counts as owner everywhere). */
export const roleInShop = (req: any, shopId: number): string | undefined => {
  if (req.user?.role === 'admin') return 'owner';
  return (req.user?.memberships as { shopId: number; role: string }[] | undefined)?.find((m) => m.shopId === shopId)?.role;
};

export const requireShopId = (req: any): number => {
  if (typeof req.user?.shopId === 'number' && req.user.shopId > 0) return req.user.shopId;
  throw Object.assign(new Error('No active shop selected'), { statusCode: 400 });
};

// Bills have their own live events (orderChanged); every other audited change is announced by area.
const NOT_LIVE_AREAS = new Set(['order', 'order_slip', 'user']);

/** Writes the audit log and tells other open back-office pages that this area changed. */
export const audit = (req: any, action: string, entityType: string, entityId?: string | number | null, detail?: any) => {
  if (!NOT_LIVE_AREAS.has(entityType)) orderEventHub.publishWork(entityType, req.user?.userId ?? null, req.user?.shopId);
  return auditLogRepository.log({ userId: req.user?.userId ?? null, action, entityType, entityId, detail, ipAddress: req.ip });
};
