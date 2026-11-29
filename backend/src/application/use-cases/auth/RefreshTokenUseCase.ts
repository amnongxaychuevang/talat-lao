import { fail } from '../../../domain/errors';
import type { IRefreshTokenRepository } from '../../../domain/interfaces/IUserRepository';
import { signAccessToken, sessionUser } from './tokens';

// Swaps a refresh token for a new pair (rotation): the old one stops working at once.
class RefreshTokenUseCase {
  refreshTokenRepository: IRefreshTokenRepository;
  constructor(refreshTokenRepository: IRefreshTokenRepository) {
    this.refreshTokenRepository = refreshTokenRepository;
  }

  async execute(rawToken: string, client: { userAgent?: string; ip?: string | null } = {}) {
    const row = await this.refreshTokenRepository.findValid(rawToken);
    if (!row) throw fail('Session expired, please sign in again', 401);
    if (!row.user.isActive) throw fail('Your account has been banned', 403);

    // Same session (device): the new token first, then the old one stops, so the session is never empty.
    const { rawToken: refreshToken, sessionId } = await this.refreshTokenRepository.issue(row.userId, client.userAgent, { sessionId: row.sessionId, ip: client.ip });
    await this.refreshTokenRepository.revoke(rawToken);
    // Role is read from the database, so a role change applies on the next refresh.
    return { token: signAccessToken(row.user, sessionId), refreshToken, user: sessionUser(row.user) };
  }
}

export default RefreshTokenUseCase;
