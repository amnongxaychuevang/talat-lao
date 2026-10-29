import { fail } from '../../../domain/errors';
import type { IRefreshTokenRepository } from '../../../domain/interfaces/IUserRepository';
import { signAccessToken, sessionUser } from './tokens';

// Swaps a refresh token for a new pair (rotation): the old one stops working at once.
class RefreshTokenUseCase {
  refreshTokenRepository: IRefreshTokenRepository;
  constructor(refreshTokenRepository: IRefreshTokenRepository) {
    this.refreshTokenRepository = refreshTokenRepository;
  }

  async execute(rawToken: string, userAgent?: string) {
    const row = await this.refreshTokenRepository.findValid(rawToken);
    if (!row) throw fail('Session expired, please sign in again', 401);
    if (!row.user.isActive) throw fail('Your account has been banned', 403);

    await this.refreshTokenRepository.revoke(rawToken);
    const { rawToken: refreshToken } = await this.refreshTokenRepository.issue(row.userId, userAgent);
    // Role is read from the database, so a role change applies on the next refresh.
    return { token: signAccessToken(row.user), refreshToken, user: sessionUser(row.user) };
  }
}

export default RefreshTokenUseCase;
