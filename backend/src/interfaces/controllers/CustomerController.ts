import bcrypt from 'bcryptjs';
import userRepository from '../../infrastructure/repositories/UserRepository';
import refreshTokenRepository from '../../infrastructure/repositories/RefreshTokenRepository';
import { forbidden, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, shopIdOf } from './http';

const requireCustomer = async (userId: number, shopId?: number) => {
  const customer = await userRepository.getCustomer(userId, shopId);
  if (!customer) throw notFound('Customer not found');
  return customer;
};

// Staff: customer list ranked by total purchase, profile edits, ban / unban. Delete is admin only.
class CustomerController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const isActive = req.query.status === 'banned' ? false : req.query.status === 'active' ? true : undefined;
      res.json({ success: true, data: await userRepository.listCustomers({ search, page, limit, isActive, shopId: shopIdOf(req) }) });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { customer: await requireCustomer(idParam(req.params.id), shopIdOf(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      const shopId = shopIdOf(req);
      await requireCustomer(userId, shopId);
      const { password, ...profile } = req.body;
      // A customer account belongs to the whole marketplace: a shop may correct contact details of its own
      // customers, but only the platform admin resets a password or sets the account-wide member discount
      // (it changes prices in every shop).
      if (req.user.role !== 'admin' && (password || profile.discountPercent !== undefined)) {
        throw forbidden('Only the platform admin can reset a password or set a member discount');
      }
      // 0 % is "no discount"; kept as empty so the customer list does not show "0 %".
      if (profile.discountPercent === 0) profile.discountPercent = null;
      await userRepository.update(userId, { ...profile, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) });
      if (password) await refreshTokenRepository.revokeAllForUser(userId);
      audit(req, 'update', 'customer', userId, { ...profile, passwordReset: !!password });
      res.json({ success: true, data: { customer: await requireCustomer(userId, shopId) } });
    } catch (error) {
      next(error);
    }
  }

  async setStatus(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      await requireCustomer(userId);
      await userRepository.update(userId, { isActive: req.body.isActive });
      if (!req.body.isActive) await refreshTokenRepository.revokeAllForUser(userId);
      audit(req, req.body.isActive ? 'unban' : 'ban', 'customer', userId);
      res.json({ success: true, data: { customer: await requireCustomer(userId) } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      const customer = await requireCustomer(userId);
      await userRepository.deleteCustomer(userId);
      audit(req, 'delete', 'customer', userId, { username: customer.username });
      res.json({ success: true, message: 'Customer deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export default new CustomerController();
