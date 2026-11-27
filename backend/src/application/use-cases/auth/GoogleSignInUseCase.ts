import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fail } from '../../../domain/errors';
import { ROLES } from '../../../domain/roles';
import type { IGoogleIdentity } from '../../../domain/interfaces/IGoogleIdentity';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { signAccessToken, sessionUser } from './tokens';

// A username from the e-mail's first part, in the same shape as a typed one (3–30 of A-Z 0-9 . _ -).
export const usernameFromEmail = (email: string | null) => {
  const base = (email ?? '').split('@')[0]!.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 24);
  return base.length >= 3 ? base : `user${base}`;
};

// "Continue with Google": signs in the customer linked to that Google account, or creates one.
// Only customers: a staff account is never created or reached this way.
class GoogleSignInUseCase {
  constructor(
    private userRepository: IUserRepository,
    private refreshTokenRepository: IRefreshTokenRepository,
    private google: IGoogleIdentity,
  ) {}

  async execute(credential: string, userAgent?: string) {
    const profile = await this.google.verify(credential);
    if (!profile.emailVerified) throw fail('This Google account has no verified e-mail', 401);

    let user = await this.userRepository.findByGoogleId(profile.googleId);
    let created = false;
    if (!user && profile.email) {
      const byEmail = await this.userRepository.findByEmail(profile.email);
      if (byEmail) {
        if (byEmail.role !== ROLES.customer) throw fail('Google sign-in is for customers only', 403);
        await this.userRepository.update(byEmail.userId, { googleId: profile.googleId });
        user = { ...byEmail, googleId: profile.googleId };
      }
    }
    if (!user) {
      // A free username: the e-mail name, with a few digits when it is taken.
      const base = usernameFromEmail(profile.email);
      let username = base;
      for (let i = 0; await this.userRepository.findByUsername(username); i++) {
        if (i > 20) throw fail('Could not create the account, please try again', 500);
        username = `${base}${crypto.randomInt(1000, 9999)}`;
      }
      user = await this.userRepository.create({
        username,
        // Signs in with Google only; a random password nobody knows (the shop can set one later).
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
        role: ROLES.customer,
        googleId: profile.googleId,
        email: profile.email ?? undefined,
        fullName: profile.name ?? undefined,
      });
      created = true;
    }
    if (user.role !== ROLES.customer) throw fail('Google sign-in is for customers only', 403);
    if (!user.isActive) throw Object.assign(fail('Your account has been banned', 403), { userId: user.userId });

    const { rawToken: refreshToken } = await this.refreshTokenRepository.issue(user.userId, userAgent);
    this.userRepository.update(user.userId, { lastLogin: new Date() })
      .catch((err) => console.error('Failed to update lastLogin:', err));
    return { token: signAccessToken(user), refreshToken, user: sessionUser(user), created };
  }
}

export default GoogleSignInUseCase;
