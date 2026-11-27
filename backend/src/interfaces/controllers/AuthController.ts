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
import { audit } from './http';

const loginUseCase = new LoginUseCase(userRepository, refreshTokenRepository);
const refreshTokenUseCase = new RefreshTokenUseCase(refreshTokenRepository);
const registerUseCase = new RegisterCustomerUseCase(userRepository, refreshTokenRepository);
const googleSignInUseCase = new GoogleSignInUseCase(userRepository, refreshTokenRepository, googleIdentity);
const facebookSignInUseCase = new FacebookSignInUseCase(userRepository, refreshTokenRepository, facebookIdentity);

class AuthController {
  async login(req: any, res: any, next: any) {
    try {
      const result = await loginUseCase.execute(req.body.username, req.body.password, req.headers['user-agent']);
      auditLogRepository.log({ userId: result.user.userId, action: 'login', entityType: 'user', entityId: result.user.userId, ipAddress: req.ip });
      res.json({ success: true, data: result });
    } catch (error: any) {
      if (error.statusCode === 401 || error.statusCode === 403) {
        auditLogRepository.log({
          userId: error.userId ?? null, action: 'login_failed', entityType: 'user',
          detail: { username: req.body.username }, ipAddress: req.ip,
        });
      }
      next(error);
    }
  }

  async register(req: any, res: any, next: any) {
    try {
      const result = await registerUseCase.execute(req.body, req.headers['user-agent']);
      auditLogRepository.log({ userId: result.user.userId, action: 'create', entityType: 'user', entityId: result.user.userId, ipAddress: req.ip });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  /** Continue with Google: signs in, or creates the customer account on first use. */
  async google(req: any, res: any, next: any) {
    try {
      const { created, ...result } = await googleSignInUseCase.execute(req.body.credential, req.headers['user-agent']);
      auditLogRepository.log({
        userId: result.user.userId, action: created ? 'create' : 'login', entityType: 'user', entityId: result.user.userId,
        detail: { via: 'google' }, ipAddress: req.ip,
      });
      res.status(created ? 201 : 200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  /** Continue with Facebook: signs in, or creates the customer account on first use. */
  async facebook(req: any, res: any, next: any) {
    try {
      const { created, ...result } = await facebookSignInUseCase.execute(req.body.accessToken, req.headers['user-agent']);
      auditLogRepository.log({
        userId: result.user.userId, action: created ? 'create' : 'login', entityType: 'user', entityId: result.user.userId,
        detail: { via: 'facebook' }, ipAddress: req.ip,
      });
      res.status(created ? 201 : 200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: any, res: any, next: any) {
    try {
      const result = await refreshTokenUseCase.execute(req.body.refreshToken, req.headers['user-agent']);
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
      await refreshTokenRepository.revokeAllForUser(user.userId);
      audit(req, 'update', 'user', user.userId, { field: 'password' });
      res.json({ success: true, message: 'Password changed. Please sign in again on your other devices.' });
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

export default new AuthController();
