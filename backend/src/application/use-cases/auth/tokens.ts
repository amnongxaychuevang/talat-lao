import jwt from 'jsonwebtoken';
import { fail } from '../../../domain/errors';

// Short-lived on purpose: a stolen access token is useless after 15 minutes, and the
// refresh token (which CAN be revoked server-side) carries the "stay logged in" time.
export const signAccessToken = (user: { userId: number; role: string }) =>
  jwt.sign({ userId: user.userId, role: user.role }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    algorithm: 'HS256',
  });

// Short-lived single-use reset token: embeds a prefix of passwordHash so changing the password invalidates it.
export const signResetToken = (user: { userId: number; passwordHash: string }) =>
  jwt.sign(
    { userId: user.userId, purpose: 'password_reset', fp: user.passwordHash.slice(0, 12) },
    process.env.JWT_SECRET as string,
    { expiresIn: '30m', algorithm: 'HS256' },
  );

export const verifyResetToken = (token: string): { userId: number; fp: string } => {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as any;
    if (payload?.purpose !== 'password_reset' || typeof payload.userId !== 'number' || typeof payload.fp !== 'string') {
      throw fail('Invalid or expired reset link', 400);
    }
    return { userId: payload.userId, fp: payload.fp };
  } catch {
    throw fail('Invalid or expired reset link', 400);
  }
};

export const sessionUser = (user: any) => ({
  userId: user.userId,
  username: user.username,
  role: user.role,
  fullName: user.fullName ?? null,
});
