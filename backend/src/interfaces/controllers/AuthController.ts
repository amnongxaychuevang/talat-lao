import bcrypt from 'bcryptjs';
import userRepository from '../../infrastructure/repositories/UserRepository';
import refreshTokenRepository from '../../infrastructure/repositories/RefreshTokenRepository';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';
import LoginUseCase from '../../application/use-cases/auth/LoginUseCase';
import RefreshTokenUseCase from '../../application/use-cases/auth/RefreshTokenUseCase';
import RegisterCustomerUseCase from '../../application/use-cases/auth/RegisterCustomerUseCase';
import { audit } from './http';

const loginUseCase = new LoginUseCase(userRepository, refreshTokenRepository);
const refreshTokenUseCase = new RefreshTokenUseCase(refreshTokenRepository);
const registerUseCase = new RegisterCustomerUseCase(userRepository, refreshTokenRepository);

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
      const user = await userRepository.findPublicById(req.user.userId);
      res.json({ success: true, data: { user } });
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
}

export default new AuthController();
