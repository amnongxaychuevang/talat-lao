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

export const shopIdOf = (req: any): number | undefined => (typeof req.user?.shopId === 'number' ? req.user.shopId : undefined);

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
