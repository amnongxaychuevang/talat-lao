import type { IRefreshTokenRepository } from '../../../domain/interfaces/IUserRepository';
import { sessionUser, signAccessToken, signTwoFactorChallenge } from './tokens';

/** The device signing in: shown on the account's "signed-in devices" list. */
export interface ClientInfo {
  userAgent?: string;
  ip?: string | null;
}

export interface OpenedSession {
  token: string;
  refreshToken: string;
  user: ReturnType<typeof sessionUser>;
}

export interface TwoFactorRequired {
  twoFactorRequired: true;
  /** Short-lived ticket for POST /auth/2fa/verify (5 minutes). */
  challenge: string;
}

export type SignInResult = OpenedSession | TwoFactorRequired;

/** A new session (device): refresh token + access token bound to it. */
export async function openSession(refreshTokens: IRefreshTokenRepository, user: any, client: ClientInfo = {}): Promise<OpenedSession> {
  const { rawToken, sessionId } = await refreshTokens.issue(user.userId, client.userAgent, { ip: client.ip });
  return { token: signAccessToken(user, sessionId), refreshToken: rawToken, user: sessionUser(user) };
}

/**
 * The first step (password, Google or Facebook) is done. An account with two-step sign-in gets a
 * ticket and must send the code from its app; everyone else is signed in at once.
 */
export async function finishSignIn(refreshTokens: IRefreshTokenRepository, user: any, client: ClientInfo, method: string): Promise<SignInResult> {
  if (user.totpEnabledAt) return { twoFactorRequired: true, challenge: signTwoFactorChallenge(user, method) };
  return openSession(refreshTokens, user, client);
}

export const isTwoFactorRequired = (r: SignInResult): r is TwoFactorRequired => 'twoFactorRequired' in r;
