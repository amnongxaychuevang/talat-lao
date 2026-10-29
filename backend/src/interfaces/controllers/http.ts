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

export const viewer = (req: any) => ({ userId: req.user?.userId, role: req.user?.role });

export const audit = (req: any, action: string, entityType: string, entityId?: string | number | null, detail?: any) =>
  auditLogRepository.log({ userId: req.user?.userId ?? null, action, entityType, entityId, detail, ipAddress: req.ip });
