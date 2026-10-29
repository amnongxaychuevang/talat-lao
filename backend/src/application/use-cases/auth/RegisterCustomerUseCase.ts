import bcrypt from 'bcryptjs';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import type { AddressCountry } from '../../../domain/address';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { signAccessToken, sessionUser } from './tokens';

export interface RegisterInput {
  username: string;
  password: string;
  fullName?: string;
  phone: string;
  country: AddressCountry;
  addressDetail: string;
  province: string;
  district: string;
  village?: string;
  subDistrict?: string;
  zipcode?: string;
}

// Self sign-up: username + password + phone + address. No email needed.
class RegisterCustomerUseCase {
  userRepository: IUserRepository; refreshTokenRepository: IRefreshTokenRepository;
  constructor(userRepository: IUserRepository, refreshTokenRepository: IRefreshTokenRepository) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  async execute(input: RegisterInput, userAgent?: string) {
    const username = input.username.trim();
    if (await this.userRepository.findByUsername(username)) throw fail('Username already exists', 409);

    const { password, ...profile } = input;
    const user = await this.userRepository.create({
      ...profile,
      username,
      role: ROLES.customer,
      passwordHash: await bcrypt.hash(password, 10),
    });

    const { rawToken: refreshToken } = await this.refreshTokenRepository.issue(user.userId, userAgent);
    return { token: signAccessToken(user), refreshToken, user: sessionUser(user) };
  }
}

export default RegisterCustomerUseCase;
