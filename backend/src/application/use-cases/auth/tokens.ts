import jwt from 'jsonwebtoken';

// Short-lived on purpose: a stolen access token is useless after 15 minutes, and the
// refresh token (which CAN be revoked server-side) carries the "stay logged in" time.
export const signAccessToken = (user: { userId: number; role: string }) =>
  jwt.sign({ userId: user.userId, role: user.role }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    algorithm: 'HS256',
  });

export const sessionUser = (user: any) => ({
  userId: user.userId,
  username: user.username,
  role: user.role,
  fullName: user.fullName ?? null,
});
