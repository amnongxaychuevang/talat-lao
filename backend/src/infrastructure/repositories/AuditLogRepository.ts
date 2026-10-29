import prisma from '../database/PrismaClient';

class AuditLogRepository {
  /**
   * Records one accountability entry. Never throws — a logging failure must
   * not break the action it is observing (price change, bill edit, login, ...).
   */
  async log({ userId, action, entityType, entityId, detail, ipAddress }: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    detail?: any;
    ipAddress?: string | null;
  }) {
    try {
      return await prisma.auditLog.create({
        data: {
          userId: userId ?? null,
          action: action as any,
          entityType,
          entityId: entityId != null ? String(entityId) : null,
          detail: detail !== undefined ? detail : undefined,
          ipAddress: ipAddress ?? null,
        },
      });
    } catch (err) {
      console.error('[AuditLog] failed to write entry:', err);
      return null;
    }
  }

  async findMany({ search = '', entityType, action, page = 1, limit = 50 }: {
    search?: string; entityType?: string; action?: string; page?: number; limit?: number;
  } = {}) {
    const skip = (page - 1) * limit;
    const where: any = {
      ...(entityType ? { entityType } : {}),
      ...(action ? { action } : {}),
    };
    if (search) {
      where.OR = [
        { entityId: search },
        { entityType: { contains: search } },
        { ipAddress: { contains: search } },
        { user: { username: { contains: search } } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { userId: true, username: true, role: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page, limit };
  }
}

export default new AuditLogRepository();
