import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import type { IRefreshTokenRepository, SessionInfo } from '../../domain/interfaces/IUserRepository';

const DAYS = Number(process.env.REFRESH_TOKEN_DAYS || 30);
const hash = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');

// Only the hash is stored, so a database leak does not hand out working sessions.
// A session (one sign-in on one device) keeps its id through every rotation of its token.
class RefreshTokenRepository implements IRefreshTokenRepository {
  async issue(userId: number, userAgent?: string, opts: { sessionId?: string; ip?: string | null } = {}) {
    const rawToken = crypto.randomBytes(48).toString('base64url');
    const sessionId = opts.sessionId ?? crypto.randomUUID();
    await prisma.refreshToken.create({
      data: {
        userId,
        sessionId,
        tokenHash: hash(rawToken),
        userAgent: userAgent?.slice(0, 255) ?? null,
        ipAddress: opts.ip?.slice(0, 45) ?? null,
        expiresAt: new Date(Date.now() + DAYS * 24 * 60 * 60 * 1000),
      },
    });
    return { rawToken, sessionId };
  }

  async findValid(rawToken: string) {
    const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hash(rawToken) }, include: { user: true } });
    if (!row || row.revokedAt || row.expiresAt < new Date()) return null;
    return row;
  }

  async revoke(rawToken: string) {
    await prisma.refreshToken.updateMany({ where: { tokenHash: hash(rawToken), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  // Ban or password reset: every device has to sign in again.
  async revokeAllForUser(userId: number) {
    await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** The user's signed-in devices: the live token of each session, newest use first. */
  async listSessions(userId: number): Promise<SessionInfo[]> {
    const rows = await prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { sessionId: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
    });
    const firstSeen = await prisma.refreshToken.groupBy({
      by: ['sessionId'],
      where: { sessionId: { in: [...new Set(rows.map((r) => r.sessionId))] } },
      _min: { createdAt: true },
    });
    const started = new Map(firstSeen.map((r) => [r.sessionId, r._min.createdAt]));
    const seen = new Set<string>();
    return rows.filter((r) => !seen.has(r.sessionId) && seen.add(r.sessionId)).map((r) => ({
      sessionId: r.sessionId,
      userAgent: r.userAgent,
      ipAddress: r.ipAddress,
      signedInAt: started.get(r.sessionId) ?? r.createdAt,
      lastUsedAt: r.createdAt,
      expiresAt: r.expiresAt,
    }));
  }

  /** Signs one device out; false when it is not one of this user's live sessions. */
  async revokeSession(userId: number, sessionId: string) {
    const res = await prisma.refreshToken.updateMany({ where: { userId, sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
    return res.count > 0;
  }

  async revokeOtherSessions(userId: number, keepSessionId: string | null) {
    const res = await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(keepSessionId ? { sessionId: { not: keepSessionId } } : {}) },
      data: { revokedAt: new Date() },
    });
    return res.count;
  }
}

export default new RefreshTokenRepository();
