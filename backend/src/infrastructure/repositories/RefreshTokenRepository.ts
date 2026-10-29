import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import type { IRefreshTokenRepository } from '../../domain/interfaces/IUserRepository';

const DAYS = Number(process.env.REFRESH_TOKEN_DAYS || 30);
const hash = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');

// Only the hash is stored, so a database leak does not hand out working sessions.
class RefreshTokenRepository implements IRefreshTokenRepository {
  async issue(userId: number, userAgent?: string) {
    const rawToken = crypto.randomBytes(48).toString('base64url');
    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hash(rawToken),
        userAgent: userAgent?.slice(0, 255) ?? null,
        expiresAt: new Date(Date.now() + DAYS * 24 * 60 * 60 * 1000),
      },
    });
    return { rawToken };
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
}

export default new RefreshTokenRepository();
