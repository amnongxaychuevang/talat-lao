import jwt from 'jsonwebtoken';
import { fail } from '../../../domain/errors';

// Short-lived on purpose: a stolen access token is useless after 15 minutes, and the
// refresh token (which CAN be revoked server-side) carries the "stay logged in" time.
// `sid`: the session (device) it belongs to; signing that device out ends it at once (AuthMiddleware).
export const signAccessToken = (user: { userId: number; role: string }, sessionId?: string) =>
  jwt.sign({ userId: user.userId, role: user.role, ...(sessionId ? { sid: sessionId } : {}) }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    algorithm: 'HS256',
  });

/**
 * An access token, or null. Only these open the API: a password-reset link or a two-step sign-in
 * ticket is signed with the same key but carries a `purpose`, and must never work as a sign-in.
 */
export function decodeAccessToken(token: string): { userId: number; role?: string; sid?: string } | null {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as any;
    if (!payload || payload.purpose || typeof payload.userId !== 'number') return null;
    return payload;
  } catch {
    return null;
  }
}

// Password (or Google / Facebook) was right but the account has two-step sign-in: this short-lived
// ticket proves the first step, and the code from the app completes it (5 minutes, nothing else).
export const signTwoFactorChallenge = (user: { userId: number }, method: string) =>
  jwt.sign({ userId: user.userId, purpose: 'two_factor', method }, process.env.JWT_SECRET as string, { expiresIn: '5m', algorithm: 'HS256' });

export const verifyTwoFactorChallenge = (token: string): { userId: number; method: string } => {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as any;
    if (payload?.purpose !== 'two_factor' || typeof payload.userId !== 'number') throw new Error('bad');
    return { userId: payload.userId, method: String(payload.method || 'password') };
  } catch {
    throw fail('The sign-in took too long, please start again', 401);
  }
};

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
