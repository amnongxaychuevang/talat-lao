import bcrypt from 'bcryptjs';
import { fail } from '../../../domain/errors';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { finishSignIn, type ClientInfo } from './session';
import { normalizeLaoPhone } from './RegisterCustomerUseCase';

class LoginUseCase {
  userRepository: IUserRepository; refreshTokenRepository: IRefreshTokenRepository;
  constructor(userRepository: IUserRepository, refreshTokenRepository: IRefreshTokenRepository) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  async execute(username: string, password: string, client: ClientInfo = {}) {
    const id = username.trim();
    let user = await this.userRepository.findByUsername(id);
    if (!user && id.includes('@')) {
      user = await this.userRepository.findByEmail(id);
    }
    if (!user && /^\+?[\d\s-]{8,20}$/.test(id)) {
      user = (await this.userRepository.findByPhone(normalizeLaoPhone(id)))
        ?? (await this.userRepository.findByPhone(id));
    }
    // Same message for unknown user and wrong password, so it does not reveal which accounts exist.
    const isMatch = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !isMatch) throw Object.assign(fail('Invalid username or password', 401), { userId: user?.userId ?? null });
    if (!user.isActive) throw Object.assign(fail('Your account has been banned', 403), { userId: user.userId });

    this.userRepository.update(user.userId, { lastLogin: new Date() })
      .catch((err) => console.error('Failed to update lastLogin:', err));

    // Signed in, or (two-step sign-in on) a ticket to send with the code from the app.
    const result = await finishSignIn(this.refreshTokenRepository, user, client, 'password');
    return { ...result, userId: user.userId as number };
  }
}

export default LoginUseCase;
