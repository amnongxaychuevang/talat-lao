import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import { cleanReport, fingerprintKey, type ErrorReport } from '../../domain/errorLogs';

export interface ErrorEntry extends ErrorReport {
  method?: string | null;
  statusCode?: number | null;
  userId?: number | null;
  userAgent?: string | null;
}

class ErrorLogRepository {
  /** One more occurrence: a new row, or the count and time on the existing one (reopened if it was fixed). */
  async record(entry: ErrorEntry): Promise<{ isNew: boolean }> {
    const e = cleanReport(entry);
    const fingerprint = crypto.createHash('sha256').update(fingerprintKey(e)).digest('hex');
    const now = new Date();
    const bump = () => prisma.errorLog.update({
      where: { fingerprint },
      data: { count: { increment: 1 }, lastSeenAt: now, resolvedAt: null, userId: e.userId ?? undefined, userAgent: e.userAgent?.slice(0, 300) ?? undefined },
    });
    if (await prisma.errorLog.findUnique({ where: { fingerprint }, select: { errorId: true } })) {
      await bump();
      return { isNew: false };
    }
    try {
      await prisma.errorLog.create({
        data: {
          fingerprint, source: e.source, message: e.message, stack: e.stack, path: e.path,
          method: e.method?.slice(0, 10) ?? null, statusCode: e.statusCode ?? null, userId: e.userId ?? null,
          userAgent: e.userAgent?.slice(0, 300) ?? null, firstSeenAt: now, lastSeenAt: now,
        },
      });
      return { isNew: true };
    } catch (err: any) {
      if (err.code !== 'P2002') throw err; // the same error, recorded a moment ago by another request
      await bump();
      return { isNew: false };
    }
  }

  async list({ status = 'open', source, page = 1, limit = 20 }: { status?: 'open' | 'resolved' | 'all'; source?: string; page?: number; limit?: number }) {
    const where: any = {};
    if (status === 'open') where.resolvedAt = null;
    if (status === 'resolved') where.resolvedAt = { not: null };
    if (source === 'server' || source === 'browser') where.source = source;
    const [errors, total] = await Promise.all([
      prisma.errorLog.findMany({ where, orderBy: { lastSeenAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.errorLog.count({ where }),
    ]);
    return { errors, total, page, limit };
  }

  countOpen() {
    return prisma.errorLog.count({ where: { resolvedAt: null } });
  }

  setResolved(errorId: number, resolved: boolean) {
    return prisma.errorLog.update({ where: { errorId }, data: { resolvedAt: resolved ? new Date() : null } });
  }

  /** Fixed errors not seen for this many days are dropped. */
  removeOldResolved(days: number) {
    return prisma.errorLog.deleteMany({ where: { resolvedAt: { not: null }, lastSeenAt: { lt: new Date(Date.now() - days * 86_400_000) } } });
  }
}

export default new ErrorLogRepository();
