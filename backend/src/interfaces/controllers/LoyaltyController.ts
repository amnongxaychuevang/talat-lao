import loyaltyRepository from '../../infrastructure/repositories/LoyaltyRepository';
import userRepository from '../../infrastructure/repositories/UserRepository';
import { ROLES } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, shopIdOf } from './http';

const entryView = (e: any) => ({
  entryId: e.entryId, points: e.points, reason: e.reason, note: e.note, createdAt: e.createdAt,
  orderId: e.orderId, orderNo: e.order?.orderNo ?? null,
});

class LoyaltyController {
  /** Public: whether points are on and how they work (checkout and account pages). */
  async rules(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { rules: await loyaltyRepository.rules() } });
    } catch (error) {
      next(error);
    }
  }

  async saveRules(req: any, res: any, next: any) {
    try {
      await loyaltyRepository.saveRules(req.body);
      audit(req, 'update', 'loyalty_setting', 1, req.body);
      res.json({ success: true, data: { rules: await loyaltyRepository.rules() } });
    } catch (error) {
      next(error);
    }
  }

  /** Customer: balance and history. */
  async mine(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const [balance, history] = await Promise.all([loyaltyRepository.balance(req.user.userId), loyaltyRepository.history(req.user.userId, { page, limit })]);
      res.json({ success: true, data: { balance, ...history, entries: history.entries.map(entryView) } });
    } catch (error) {
      next(error);
    }
  }

  /** Staff: a customer's balance and history. */
  async ofCustomer(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      // A shop sees the points of its own customers only.
      if (!(await userRepository.getCustomer(userId, shopIdOf(req)))) throw notFound('Customer not found');
      const { page, limit } = pageParams(req.query, 20);
      const [balance, history] = await Promise.all([loyaltyRepository.balance(userId), loyaltyRepository.history(userId, { page, limit })]);
      res.json({ success: true, data: { balance, ...history, entries: history.entries.map(entryView) } });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: add or take points by hand (with a reason); never below zero. */
  async adjust(req: any, res: any, next: any) {
    try {
      const userId = idParam(req.params.id);
      const user = await userRepository.findById(userId);
      if (!user || user.role !== ROLES.customer) throw notFound('Customer not found');
      const balance = await loyaltyRepository.balance(userId);
      if (balance + req.body.points < 0) throw fail('The customer does not have that many points', 409);
      await loyaltyRepository.add({ userId, points: req.body.points, reason: 'adjust', note: req.body.note, createdBy: req.user.userId });
      audit(req, 'update', 'loyalty', userId, { points: req.body.points, note: req.body.note });
      res.json({ success: true, data: { balance: balance + req.body.points } });
    } catch (error) {
      next(error);
    }
  }
}

export default new LoyaltyController();
