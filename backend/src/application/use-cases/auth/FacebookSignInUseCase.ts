import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import type { IFacebookIdentity } from '../../../domain/interfaces/IFacebookIdentity';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { usernameFromEmail } from './GoogleSignInUseCase';
import { signAccessToken, sessionUser } from './tokens';

// "Continue with Facebook": signs in the customer linked to that Facebook account, or creates one.
// Only customers: a staff account is never created or reached this way.
class FacebookSignInUseCase {
  constructor(
    private userRepository: IUserRepository,
    private refreshTokenRepository: IRefreshTokenRepository,
    private facebook: IFacebookIdentity,
  ) {}

  async execute(accessToken: string, userAgent?: string) {
    const profile = await this.facebook.verify(accessToken);

    let user = await this.userRepository.findByFacebookId(profile.facebookId);
    let created = false;
    if (!user && profile.email) {
      const byEmail = await this.userRepository.findByEmail(profile.email);
      if (byEmail) {
        if (byEmail.role !== ROLES.customer) throw fail('Facebook sign-in is for customers only', 403);
        await this.userRepository.update(byEmail.userId, { facebookId: profile.facebookId });
        user = { ...byEmail, facebookId: profile.facebookId };
      }
    }
    if (!user) {
      const base = profile.email ? usernameFromEmail(profile.email) : `fb${profile.facebookId.slice(-8)}`;
      let username = base;
      for (let i = 0; await this.userRepository.findByUsername(username); i++) {
        if (i > 20) throw fail('Could not create the account, please try again', 500);
        username = `${base}${crypto.randomInt(1000, 9999)}`;
      }
      user = await this.userRepository.create({
        username,
        // Signs in with Facebook only; a random password nobody knows.
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
        role: ROLES.customer,
        facebookId: profile.facebookId,
        email: profile.email ?? undefined,
        fullName: profile.name ?? undefined,
      });
      created = true;
    }
    if (user.role !== ROLES.customer) throw fail('Facebook sign-in is for customers only', 403);
    if (!user.isActive) throw Object.assign(fail('Your account has been banned', 403), { userId: user.userId });

    const { rawToken: refreshToken } = await this.refreshTokenRepository.issue(user.userId, userAgent);
    this.userRepository.update(user.userId, { lastLogin: new Date() })
      .catch((err) => console.error('Failed to update lastLogin:', err));
    return { token: signAccessToken(user), refreshToken, user: sessionUser(user), created };
  }
}

export default FacebookSignInUseCase;
