import bcrypt from 'bcryptjs';
import { fail, notFound } from '../../../domain/errors';
import type { IRefreshTokenRepository, IUserRepository } from '../../../domain/interfaces/IUserRepository';
import { verifyTwoFactorChallenge } from './tokens';
import { openSession, type ClientInfo } from './session';

/** What two-step sign-in needs from outside: the code maths and the secret's encryption (infrastructure). */
export interface TotpTools {
  newSecret(): string;
  verifyCode(secret: string, code: string): number | null;
  otpauthUrl(secret: string, account: string, issuer: string): string;
  qrDataUrl(text: string): Promise<string>;
  newRecoveryCodes(): string[];
  hashRecoveryCode(code: string): string;
  seal(plain: string): string;
  open(sealed: string | null | undefined): string | null;
}

const ISSUER = 'TalatLao';

/**
 * Two-step sign-in with an authenticator app (free, no SMS). Turning it on: setup shows a QR code,
 * the first code from the app confirms it and hands out 8 one-time recovery codes (lost phone).
 * Each app code works once; a recovery code works once and is then gone.
 */
class TwoFactorUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly totp: TotpTools,
  ) {}

  private async user(userId: number) {
    const user = await this.users.findById(userId);
    if (!user) throw notFound('Account not found');
    return user;
  }

  /** Step 1: a new secret (not active yet) and the QR code to scan. */
  async setup(userId: number) {
    const user = await this.user(userId);
    if (user.totpEnabledAt) throw fail('Two-step sign-in is already on', 409);
    const secret = this.totp.newSecret();
    await this.users.update(userId, { totpSecret: this.totp.seal(secret), totpLastStep: null, totpRecoveryCodes: null });
    const url = this.totp.otpauthUrl(secret, user.username, ISSUER);
    return { secret, otpauthUrl: url, qrDataUrl: await this.totp.qrDataUrl(url) };
  }

  /** Step 2: the first code proves the app works; the recovery codes are shown this once only. */
  async enable(userId: number, code: string) {
    const user = await this.user(userId);
    if (user.totpEnabledAt) throw fail('Two-step sign-in is already on', 409);
    const secret = this.totp.open(user.totpSecret);
    if (!secret) throw fail('Start the set-up again', 409);
    const step = this.totp.verifyCode(secret, code);
    if (step === null) throw fail('Wrong code, check the time on your phone and try again', 400);
    const recoveryCodes = this.totp.newRecoveryCodes();
    await this.users.update(userId, {
      totpEnabledAt: new Date(),
      totpLastStep: step,
      totpRecoveryCodes: recoveryCodes.map((c) => this.totp.hashRecoveryCode(c)),
    });
    return { recoveryCodes };
  }

  /** Turning it off needs the password and a current code (or a recovery code). */
  async disable(userId: number, password: string, code: string) {
    const user = await this.user(userId);
    if (!user.totpEnabledAt) throw fail('Two-step sign-in is off', 409);
    if (!(await bcrypt.compare(password || '', user.passwordHash))) throw fail('Wrong password', 400);
    if (!(await this.useCode(user, code))) throw fail('Wrong code', 400);
    await this.users.update(userId, { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpRecoveryCodes: null });
  }

  /** New recovery codes (the old ones stop working), after a current code. */
  async regenerateRecoveryCodes(userId: number, code: string) {
    const user = await this.user(userId);
    if (!user.totpEnabledAt) throw fail('Two-step sign-in is off', 409);
    if (!(await this.useCode(user, code, { appOnly: true }))) throw fail('Wrong code', 400);
    const recoveryCodes = this.totp.newRecoveryCodes();
    await this.users.update(userId, { totpRecoveryCodes: recoveryCodes.map((c) => this.totp.hashRecoveryCode(c)) });
    return { recoveryCodes };
  }

  /** The second step of signing in: the ticket from step one + a code → a signed-in session. */
  async verifySignIn(challenge: string, code: string, client: ClientInfo) {
    const { userId } = verifyTwoFactorChallenge(challenge);
    const user = await this.user(userId);
    if (!user.isActive) throw Object.assign(fail('Your account has been banned', 403), { userId });
    if (!user.totpEnabledAt) throw fail('The sign-in took too long, please start again', 401);
    const used = await this.useCode(user, code);
    if (!used) throw Object.assign(fail('Wrong code', 401), { userId });
    const session = await openSession(this.refreshTokens, user, client);
    return { ...session, usedRecoveryCode: used === 'recovery', recoveryCodesLeft: used === 'recovery' ? this.recoveryLeft(user) - 1 : this.recoveryLeft(user) };
  }

  /** Platform admin, for someone who lost their phone and their recovery codes. */
  async reset(userId: number) {
    await this.user(userId);
    await this.users.update(userId, { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpRecoveryCodes: null });
  }

  status(user: any) {
    return { enabled: !!user.totpEnabledAt, enabledAt: user.totpEnabledAt ?? null, recoveryCodesLeft: user.totpEnabledAt ? this.recoveryLeft(user) : 0 };
  }

  private recoveryLeft(user: any) {
    return Array.isArray(user.totpRecoveryCodes) ? user.totpRecoveryCodes.length : 0;
  }

  /**
   * Spends a code: an app code newer than the last one used (so it cannot be replayed), or one of the
   * recovery codes (removed). false when neither matches.
   */
  private async useCode(user: any, code: string, { appOnly = false } = {}): Promise<'app' | 'recovery' | false> {
    const secret = this.totp.open(user.totpSecret);
    const step = secret ? this.totp.verifyCode(secret, code) : null;
    if (step !== null) {
      if (user.totpLastStep !== null && user.totpLastStep !== undefined && step <= user.totpLastStep) return false;
      await this.users.update(user.userId, { totpLastStep: step });
      return 'app';
    }
    if (appOnly) return false;
    const hashes: string[] = Array.isArray(user.totpRecoveryCodes) ? user.totpRecoveryCodes : [];
    const hash = this.totp.hashRecoveryCode(String(code || ''));
    if (!hashes.includes(hash)) return false;
    await this.users.update(user.userId, { totpRecoveryCodes: hashes.filter((h) => h !== hash) });
    return 'recovery';
  }
}

export default TwoFactorUseCase;
