import prisma from '../database/PrismaClient';

export interface LoginEventInput {
  userId: number | null;
  identifier?: string | null;
  method: 'password' | 'google' | 'facebook' | 'two_factor';
  success: boolean;
  reason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

// Every sign-in attempt. Writing never fails the sign-in itself.
class LoginEventRepository {
  record(e: LoginEventInput) {
    return prisma.loginEvent.create({
      data: {
        userId: e.userId,
        identifier: e.identifier?.slice(0, 150) ?? null,
        method: e.method,
        success: e.success,
        reason: e.reason?.slice(0, 50) ?? null,
        ipAddress: e.ipAddress?.slice(0, 45) ?? null,
        userAgent: e.userAgent?.slice(0, 255) ?? null,
      },
    }).catch((err) => console.error('Could not record sign-in:', err.message));
  }

  /** The account's own recent sign-ins (success and failure). */
  listForUser(userId: number, limit = 20) {
    return prisma.loginEvent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { eventId: true, method: true, success: true, reason: true, ipAddress: true, userAgent: true, createdAt: true },
    });
  }

  /** Platform admin: every sign-in, newest first (failed ones to spot password guessing). */
  async list({ search = '', success, page = 1, limit = 50 }: { search?: string; success?: boolean; page?: number; limit?: number }) {
    const where: any = {};
    if (success !== undefined) where.success = success;
    if (search) where.OR = [{ identifier: { contains: search } }, { ipAddress: { contains: search } }, { user: { username: { contains: search } } }];
    const [events, total] = await Promise.all([
      prisma.loginEvent.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        include: { user: { select: { userId: true, username: true, fullName: true, role: true } } },
      }),
      prisma.loginEvent.count({ where }),
    ]);
    return { events, total, page, limit };
  }

  /** Failed attempts for one account since a moment (to warn the owner). */
  countFailedSince(userId: number, since: Date) {
    return prisma.loginEvent.count({ where: { userId, success: false, createdAt: { gte: since } } });
  }
}

export default new LoginEventRepository();
