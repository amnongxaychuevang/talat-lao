import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { usernameFromEmail } from './GoogleSignInUseCase';
import { signAccessToken, sessionUser } from './tokens';

export interface RegisterInput {
  identifier?: string;
  username?: string;
  password: string;
  fullName?: string;
  email?: string;
  phone?: string;
  addressDetail?: string;
  province?: string;
  district?: string;
  village?: string;
}

export const normalizeLaoPhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (/^\d{8}$/.test(digits)) return `+85620${digits}`;
  if (/^0?20\d{8}$/.test(digits)) return `+85620${digits.slice(-8)}`;
  if (/^85620\d{8}$/.test(digits)) return `+${digits}`;
  return raw.trim();
};

// Self sign-up: accepts username, phone, or email in one field + password.
class RegisterCustomerUseCase {
  userRepository: IUserRepository; refreshTokenRepository: IRefreshTokenRepository;
  constructor(userRepository: IUserRepository, refreshTokenRepository: IRefreshTokenRepository) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  private async uniqueUsername(base: string): Promise<string> {
    let candidate = base.slice(0, 26);
    for (let i = 0; await this.userRepository.findByUsername(candidate); i++) {
      if (i > 20) throw fail('Could not create the account, please try again', 500);
      candidate = `${base.slice(0, 24)}${crypto.randomInt(1000, 9999)}`;
    }
    return candidate;
  }

  async execute(input: RegisterInput, userAgent?: string) {
    let username = input.username?.trim() || '';
    let email = input.email?.trim() || undefined;
    let phone = input.phone?.trim() || undefined;

    if (input.identifier?.trim()) {
      const id = input.identifier.trim();
      if (id.includes('@')) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) throw fail('Invalid email address');
        if (await this.userRepository.findByEmail(id)) throw fail('Email already registered', 409);
        email = id;
        username = await this.uniqueUsername(usernameFromEmail(id));
      } else if (/^\+?[\d\s-]{8,20}$/.test(id)) {
        phone = normalizeLaoPhone(id);
        if (phone.length < 9) throw fail('Phone number is too short');
        if (await this.userRepository.findByPhone(phone)) throw fail('Phone number already registered', 409);
        const digits = phone.replace(/\D/g, '');
        username = await this.uniqueUsername(`u${digits.slice(-8)}`);
      } else {
        if (!/^[A-Za-z0-9_.-]{3,30}$/.test(id)) {
          throw fail('Username must be 3-30 letters, numbers, dot, dash or underscore');
        }
        username = id;
      }
    }

    if (!username) throw fail('Username, phone number or email is required');
    if (await this.userRepository.findByUsername(username)) throw fail('Username already exists', 409);

    const { password, identifier: _id, ...profile } = input;
    const user = await this.userRepository.create({
      ...profile,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      username,
      role: ROLES.customer,
      passwordHash: await bcrypt.hash(password, 10),
    });

    const { rawToken: refreshToken } = await this.refreshTokenRepository.issue(user.userId, userAgent);
    return { token: signAccessToken(user), refreshToken, user: sessionUser(user) };
  }
}

export default RegisterCustomerUseCase;
