import bcrypt from 'bcryptjs';
import userRepository from '../../infrastructure/repositories/UserRepository';
import employeeRepository from '../../infrastructure/repositories/EmployeeRepository';
import refreshTokenRepository from '../../infrastructure/repositories/RefreshTokenRepository';
import { fail, notFound } from '../../domain/errors';
import { STAFF_ROLES } from '../../domain/roles';
import { audit, idParam } from './http';

// Admin manages back-office accounts and can ban any account (staff or customer) except their own.
class StaffController {
  async list(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { staff: await userRepository.listStaff() } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const { password, employeeId, ...rest } = req.body;
      if (await userRepository.findByUsername(rest.username)) throw fail('Username already exists', 409);

      let profile: { fullName?: string; phone?: string | null; employeeId?: number } = {};
      if (employeeId !== undefined) {
        const emp = await employeeRepository.findById(employeeId);
        if (!emp) throw notFound('Employee not found');
        if (emp.user) throw fail('Employee already has a user account', 409);
        profile = {
          employeeId: emp.employeeId,
          fullName: rest.fullName || emp.fullName,
          phone: rest.phone ?? emp.phone ?? undefined,
        };
      }

      const user = await userRepository.create({ ...rest, ...profile, passwordHash: await bcrypt.hash(password, 10) });
      audit(req, 'create', 'staff', user.userId, { username: user.username, role: user.role, employeeId: profile.employeeId });
      res.status(201).json({ success: true, data: { user } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      const target = await userRepository.findById(userId);
      if (!target || !STAFF_ROLES.includes(target.role as any)) throw notFound('Staff account not found');
      if (userId === req.user.userId && req.body.role && req.body.role !== 'admin') throw fail('You cannot remove your own admin role');

      const { password, ...rest } = req.body;
      const user = await userRepository.update(userId, { ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) });
      if (password || rest.role) await refreshTokenRepository.revokeAllForUser(userId);
      audit(req, 'update', 'staff', userId, { ...rest, passwordReset: !!password });
      res.json({ success: true, data: { user } });
    } catch (error) {
      next(error);
    }
  }

  async setStatus(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      if (userId === req.user.userId) throw fail('You cannot ban your own account');
      if (!(await userRepository.findById(userId))) throw notFound('Account not found');
      const user = await userRepository.update(userId, { isActive: req.body.isActive });
      if (!req.body.isActive) await refreshTokenRepository.revokeAllForUser(userId);
      audit(req, req.body.isActive ? 'unban' : 'ban', 'user', userId);
      res.json({ success: true, data: { user } });
    } catch (error) {
      next(error);
    }
  }
}

export default new StaffController();
