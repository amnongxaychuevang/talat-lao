import bcrypt from 'bcryptjs';
import userRepository from '../../infrastructure/repositories/UserRepository';
import refreshTokenRepository from '../../infrastructure/repositories/RefreshTokenRepository';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';
import LoginUseCase from '../../application/use-cases/auth/LoginUseCase';
import RefreshTokenUseCase from '../../application/use-cases/auth/RefreshTokenUseCase';
import RegisterCustomerUseCase from '../../application/use-cases/auth/RegisterCustomerUseCase';
import GoogleSignInUseCase from '../../application/use-cases/auth/GoogleSignInUseCase';
import FacebookSignInUseCase from '../../application/use-cases/auth/FacebookSignInUseCase';
import googleIdentity from '../../infrastructure/auth/GoogleIdentity';
import facebookIdentity from '../../infrastructure/auth/FacebookIdentity';
import shopRepo from '../../modules/shops/infrastructure/PrismaShopRepository';
import shopProfileRepository from '../../infrastructure/repositories/ShopProfileRepository';
import { isEmailEnabled, sendEmail, shopUrl } from '../../infrastructure/email/EmailSender';
import { signResetToken, verifyResetToken } from '../../application/use-cases/auth/tokens';
import { fail } from '../../domain/errors';
import { audit, idParam, pageParams } from './http';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { deletionBlock, deletedUsername, type DeletionBlock } from '../../domain/accountDeletion';
import TwoFactorUseCase from '../../application/use-cases/auth/TwoFactorUseCase';
import loginEventRepository, { type LoginEventInput } from '../../infrastructure/repositories/LoginEventRepository';
import { newSecret, verifyCode, otpauthUrl, newRecoveryCodes, hashRecoveryCode } from '../../infrastructure/auth/Totp';
import { seal, open } from '../../infrastructure/auth/SecretBox';

const loginUseCase = new LoginUseCase(userRepository, refreshTokenRepository);
const refreshTokenUseCase = new RefreshTokenUseCase(refreshTokenRepository);
const registerUseCase = new RegisterCustomerUseCase(userRepository, refreshTokenRepository);
const googleSignInUseCase = new GoogleSignInUseCase(userRepository, refreshTokenRepository, googleIdentity);
const facebookSignInUseCase = new FacebookSignInUseCase(userRepository, refreshTokenRepository, facebookIdentity);
const twoFactor = new TwoFactorUseCase(userRepository, refreshTokenRepository, {
  newSecret, verifyCode: (secret, code) => verifyCode(secret, code), otpauthUrl, newRecoveryCodes, hashRecoveryCode, seal, open,
  qrDataUrl: (text) => QRCode.toDataURL(text, { margin: 1, width: 240 }),
});

const DELETION_MESSAGES: Record<DeletionBlock, string> = {
  not_customer: 'Staff accounts are closed by the platform admin',
  shop_member: 'Leave or hand over your shop before closing your account',
  wrong_confirmation: 'Type your username to confirm',
  wrong_password: 'Password is incorrect',
};

const clientOf = (req: any) => ({ userAgent: req.headers['user-agent'], ip: req.ip });

/** Every sign-in attempt goes into the account's sign-in history. */
const recordSignIn = (req: any, e: { userId: number | null; method: LoginEventInput['method']; success: boolean; reason?: string | null; identifier?: string | null }) =>
  loginEventRepository.record({ ...e, ipAddress: req.ip, userAgent: req.headers['user-agent'] });

const failReason = (error: any) => (error?.statusCode === 403 ? 'banned' : error?.statusCode === 401 ? 'bad_credentials' : 'error');

/** A sign-in result for the client (the internal userId stays on the server). */
const reply = ({ userId: _userId, created: _created, ...result }: any) => result;

class AuthController {
  async login(req: any, res: any, next: any) {
    try {
      const result = await loginUseCase.execute(req.body.username, req.body.password, clientOf(req));
      if ('twoFactorRequired' in result) {
        // Password right, code still to come: the sign-in is recorded when the code is right.
        recordSignIn(req, { userId: result.userId, method: 'password', success: true, reason: 'two_factor_pending', identifier: req.body.username });
      } else {
        recordSignIn(req, { userId: result.userId, method: 'password', success: true, identifier: req.body.username });
        auditLogRepository.log({ userId: result.userId, action: 'login', entityType: 'user', entityId: result.userId, ipAddress: req.ip });
      }
      res.json({ success: true, data: reply(result) });
    } catch (error: any) {
      if (error.statusCode === 401 || error.statusCode === 403) {
        recordSignIn(req, { userId: error.userId ?? null, method: 'password', success: false, reason: failReason(error), identifier: req.body.username });
        auditLogRepository.log({
          userId: error.userId ?? null, action: 'login_failed', entityType: 'user',
          detail: { username: req.body.username }, ipAddress: req.ip,
        });
      }
      next(error);
    }
  }

  /** Second step: the code from the authenticator app (or a recovery code). */
  async verifyTwoFactor(req: any, res: any, next: any) {
    try {
      const result = await twoFactor.verifySignIn(req.body.challenge, req.body.code, clientOf(req));
      recordSignIn(req, { userId: result.user.userId, method: 'two_factor', success: true, reason: result.usedRecoveryCode ? 'recovery_code' : null });
      auditLogRepository.log({ userId: result.user.userId, action: 'login', entityType: 'user', entityId: result.user.userId, detail: { twoFactor: true, recoveryCode: result.usedRecoveryCode }, ipAddress: req.ip });
      res.json({ success: true, data: result });
    } catch (error: any) {
      if (error.statusCode === 401 || error.statusCode === 403) {
        recordSignIn(req, { userId: error.userId ?? null, method: 'two_factor', success: false, reason: error.userId ? 'bad_code' : 'expired' });
      }
      next(error);
    }
  }

  async register(req: any, res: any, next: any) {
    try {
      const result = await registerUseCase.execute(req.body, clientOf(req));
      auditLogRepository.log({ userId: result.user.userId, action: 'create', entityType: 'user', entityId: result.user.userId, ipAddress: req.ip });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async google(req: any, res: any, next: any) {
    return social(req, res, next, 'google', () => googleSignInUseCase.execute(req.body.credential, clientOf(req)));
  }

  async facebook(req: any, res: any, next: any) {
    return social(req, res, next, 'facebook', () => facebookSignInUseCase.execute(req.body.accessToken, clientOf(req)));
  }

  async refresh(req: any, res: any, next: any) {
    try {
      const result = await refreshTokenUseCase.execute(req.body.refreshToken, clientOf(req));
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: any, res: any, next: any) {
    try {
      if (req.body?.refreshToken) await refreshTokenRepository.revoke(req.body.refreshToken);
      audit(req, 'logout', 'user', req.user.userId);
      res.json({ success: true, message: 'Logged out' });
    } catch (error) {
      next(error);
    }
  }

  // ─── Account security: devices, sign-in history, two-step sign-in ─────
  async security(req: any, res: any, next: any) {
    try {
      const user = await userRepository.findById(req.user.userId);
      const [sessions, logins] = await Promise.all([
        refreshTokenRepository.listSessions(req.user.userId),
        loginEventRepository.listForUser(req.user.userId, 30),
      ]);
      res.json({
        success: true,
        data: {
          twoFactor: twoFactor.status(user),
          sessions: sessions.map((s) => ({ ...s, current: s.sessionId === req.user.sessionId })),
          logins,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async revokeSession(req: any, res: any, next: any) {
    try {
      const sessionId = String(req.params.sessionId || '');
      if (!(await refreshTokenRepository.revokeSession(req.user.userId, sessionId))) throw fail('Device not found', 404);
      audit(req, 'logout', 'user', req.user.userId, { device: sessionId, current: sessionId === req.user.sessionId });
      res.json({ success: true, message: 'Signed out' });
    } catch (error) {
      next(error);
    }
  }

  /** "Sign out everywhere else": every device but this one. */
  async revokeOtherSessions(req: any, res: any, next: any) {
    try {
      const count = await refreshTokenRepository.revokeOtherSessions(req.user.userId, req.user.sessionId ?? null);
      audit(req, 'logout', 'user', req.user.userId, { otherDevices: count });
      res.json({ success: true, data: { count } });
    } catch (error) {
      next(error);
    }
  }

  async setupTwoFactor(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await twoFactor.setup(req.user.userId) });
    } catch (error) {
      next(error);
    }
  }

  async enableTwoFactor(req: any, res: any, next: any) {
    try {
      const result = await twoFactor.enable(req.user.userId, req.body.code);
      audit(req, 'update', 'user', req.user.userId, { twoFactor: 'on' });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async disableTwoFactor(req: any, res: any, next: any) {
    try {
      await twoFactor.disable(req.user.userId, req.body.password, req.body.code);
      audit(req, 'update', 'user', req.user.userId, { twoFactor: 'off' });
      res.json({ success: true, message: 'Two-step sign-in is off' });
    } catch (error) {
      next(error);
    }
  }

  async regenerateRecoveryCodes(req: any, res: any, next: any) {
    try {
      const result = await twoFactor.regenerateRecoveryCodes(req.user.userId, req.body.code);
      audit(req, 'update', 'user', req.user.userId, { twoFactor: 'new_recovery_codes' });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  // ─── Platform admin ──────────────────────────────────────
  /** Someone lost their phone and recovery codes: two-step sign-in off, every device signed out. */
  async resetTwoFactor(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      await twoFactor.reset(userId);
      await refreshTokenRepository.revokeAllForUser(userId);
      audit(req, 'update', 'user', userId, { twoFactor: 'reset_by_admin' });
      res.json({ success: true, message: 'Two-step sign-in reset' });
    } catch (error) {
      next(error);
    }
  }

  async loginEvents(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 50);
      const success = req.query.result === 'failed' ? false : req.query.result === 'success' ? true : undefined;
      res.json({ success: true, data: await loginEventRepository.list({ search, success, page, limit }) });
    } catch (error) {
      next(error);
    }
  }

  async me(req: any, res: any, next: any) {
    try {
      const [user, shops] = await Promise.all([
        userRepository.findPublicById(req.user.userId),
        shopRepo.listForUser(req.user.userId),
      ]);
      res.json({ success: true, data: { user, shops } });
    } catch (error) {
      next(error);
    }
  }

  // Customers keep their own default address and phone here; each order can still use another address.
  async updateMe(req: any, res: any, next: any) {
    try {
      const user = await userRepository.update(req.user.userId, req.body);
      res.json({ success: true, data: { user } });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: any, res: any, next: any) {
    try {
      const user = await userRepository.findById(req.user.userId);
      if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      }
      await userRepository.update(user.userId, { passwordHash: await bcrypt.hash(req.body.newPassword, 10) });
      // Every other device signs in again; this one stays signed in.
      await refreshTokenRepository.revokeOtherSessions(user.userId, req.user.sessionId ?? null);
      audit(req, 'update', 'user', user.userId, { field: 'password' });
      res.json({ success: true, message: 'Password changed. Please sign in again on your other devices.' });
    } catch (error) {
      next(error);
    }
  }

  /** A customer closes their own account (typed username + password when the account has one). */
  async deleteMe(req: any, res: any, next: any) {
    try {
      const user = await userRepository.findById(req.user.userId);
      if (!user) throw fail('Account not found', 404);
      const memberships = (await shopRepo.listForUser(user.userId)).length + (await shopRepo.listPendingOwned(user.userId)).length;
      // Google / Facebook sign-ups got a random password they never knew: their typed username is the check.
      const socialOnly = !!(user.googleId || user.facebookId) && !req.body.password;
      const passwordOk = socialOnly ? null : await bcrypt.compare(String(req.body.password ?? ''), user.passwordHash);
      const block = deletionBlock({ role: user.role, shopMemberships: memberships, username: user.username, confirm: req.body.confirm, passwordOk });
      if (block) throw fail(DELETION_MESSAGES[block], block === 'not_customer' || block === 'shop_member' ? 409 : 400);
      // An unusable hash: nobody can sign in to a closed account.
      await userRepository.closeAccount(user.userId, deletedUsername(user.userId), `!closed:${crypto.randomBytes(16).toString('hex')}`);
      audit(req, 'delete', 'user', user.userId, { closedByOwner: true });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req: any, res: any, next: any) {
    try {
      const emailEnabled = isEmailEnabled();
      if (!emailEnabled) {
        return res.json({ success: true, data: { emailEnabled: false } });
      }
      const identifier = String(req.body.identifier || '').trim();
      const user = (await userRepository.findByUsername(identifier))
        ?? (identifier.includes('@') ? await userRepository.findByEmail(identifier) : null);

      if (user && user.isActive && user.email) {
        const token = signResetToken(user);
        const link = `${shopUrl()}/reset-password?token=${encodeURIComponent(token)}`;
        const profile = await shopProfileRepository.get();
        const shopName = profile.name || 'ຂາຍດີ';
        await sendEmail(user.email, {
          subject: `${shopName}: ຕັ້ງລະຫັດຜ່ານໃໝ່ / Reset password`,
          text: `ກົດລິ້ງນີ້ເພື່ອຕັ້ງລະຫັດຜ່ານໃໝ່ (ໃຊ້ໄດ້ 30 ນາທີ):\n${link}\n\nClick to reset your password (valid 30 min):\n${link}`,
          html: `<p>ກົດປຸ່ມດ້ານລຸ່ມເພື່ອຕັ້ງລະຫັດຜ່ານໃໝ່ (ລິ້ງໝົດອາຍຸໃນ 30 ນາທີ):</p><p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:bold;">ຕັ້ງລະຫັດຜ່ານໃໝ່ / Reset Password</a></p><p style="font-size:12px;color:#666;">${link}</p>`,
        }, shopName);
        auditLogRepository.log({ userId: user.userId, action: 'forgot_password', entityType: 'user', entityId: user.userId, ipAddress: req.ip });
      }
      res.json({ success: true, data: { emailEnabled: true } });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req: any, res: any, next: any) {
    try {
      const { userId, fp } = verifyResetToken(req.body.token);
      const user = await userRepository.findById(userId);
      if (!user || !user.isActive || user.passwordHash.slice(0, 12) !== fp) {
        throw fail('Invalid or expired reset link', 400);
      }
      await userRepository.update(user.userId, { passwordHash: await bcrypt.hash(req.body.newPassword, 10) });
      await refreshTokenRepository.revokeAllForUser(user.userId);
      auditLogRepository.log({ userId: user.userId, action: 'reset_password', entityType: 'user', entityId: user.userId, ipAddress: req.ip });
      res.json({ success: true, message: 'Password reset successfully.' });
    } catch (error) {
      next(error);
    }
  }
}

/** Continue with Google / Facebook: signs in, or creates the customer account on first use. */
async function social(req: any, res: any, next: any, via: 'google' | 'facebook', run: () => Promise<any>) {
  try {
    const result = await run();
    recordSignIn(req, { userId: result.userId, method: via, success: true, reason: 'twoFactorRequired' in result ? 'two_factor_pending' : null });
    if (!('twoFactorRequired' in result)) {
      auditLogRepository.log({
        userId: result.userId, action: result.created ? 'create' : 'login', entityType: 'user', entityId: result.userId,
        detail: { via }, ipAddress: req.ip,
      });
    }
    res.status(result.created ? 201 : 200).json({ success: true, data: reply(result) });
  } catch (error: any) {
    if (error.statusCode === 403 && error.userId) recordSignIn(req, { userId: error.userId, method: via, success: false, reason: 'banned' });
    next(error);
  }
}

export default new AuthController();
