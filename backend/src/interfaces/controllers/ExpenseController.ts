import expenseRepository from '../../infrastructure/repositories/ExpenseRepository';
import { isAdmin } from '../../domain/roles';
import { audit, idParam, pageParams, requireShopId, shopIdOf } from './http';

// Salaries, electricity, water, boxes... Employee entries count only after an admin approves.
class ExpenseController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const result = await expenseRepository.list({
        search, page, limit,
        shopId: shopIdOf(req),
        status: req.query.status || undefined,
        category: req.query.category || undefined,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const expense = await expenseRepository.create({ ...req.body, shopId: requireShopId(req) }, req.user.userId, isAdmin(req.user));
      audit(req, 'create', 'expense', expense.expenseId, req.body);
      res.status(201).json({ success: true, data: { expense } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const expense = await expenseRepository.decide(idParam(req.params.id), 'approved', req.user.userId, shopIdOf(req));
      audit(req, 'approve', 'expense', expense.expenseId, { amount: expense.amount });
      res.json({ success: true, data: { expense } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const expense = await expenseRepository.decide(idParam(req.params.id), 'rejected', req.user.userId, shopIdOf(req));
      audit(req, 'reject', 'expense', expense.expenseId);
      res.json({ success: true, data: { expense } });
    } catch (error) {
      next(error);
    }
  }
}

export default new ExpenseController();
