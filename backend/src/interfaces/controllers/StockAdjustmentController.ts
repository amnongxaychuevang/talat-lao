import stockAdjustmentRepository from '../../infrastructure/repositories/StockAdjustmentRepository';
import CreateStockAdjustmentUseCase from '../../application/use-cases/stock/CreateStockAdjustmentUseCase';
import ReviewStockAdjustmentUseCase from '../../application/use-cases/stock/ReviewStockAdjustmentUseCase';
import { presentStockAdjustment } from '../../application/presenters/StockPresenter';
import { effectiveRole, isAdmin } from '../../domain/roles';
import { notFound } from '../../domain/errors';
import { audit, idParam, pageParams, requireShopId, shopIdOf } from './http';

const reviewAdjustmentUseCase = new ReviewStockAdjustmentUseCase(stockAdjustmentRepository);
const createAdjustmentUseCase = new CreateStockAdjustmentUseCase(stockAdjustmentRepository, reviewAdjustmentUseCase);

class StockAdjustmentController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const role = effectiveRole(req.user) ?? req.user.role;
      const result = await stockAdjustmentRepository.list({ search, page, limit, shopId: shopIdOf(req), status: req.query.status || undefined, reason: req.query.reason || undefined });
      res.json({ success: true, data: { ...result, adjustments: result.adjustments.map((r) => presentStockAdjustment(r, role)) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const role = effectiveRole(req.user) ?? req.user.role;
      const { row, applied } = await createAdjustmentUseCase.execute(
        { lines: req.body.items, reason: req.body.reason, note: req.body.note, shopId: requireShopId(req) } as any,
        { userId: req.user.userId, isAdmin: isAdmin(req.user) },
      );
      if (applied) audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      audit(req, 'create', 'stock_adjustment', row.adjustmentId, { adjustmentNo: row.adjustmentNo, reason: row.reason });
      res.status(201).json({ success: true, data: { adjustment: presentStockAdjustment(row, role) } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const adjustmentId = idParam(req.params.id);
      const existing = await stockAdjustmentRepository.getById(adjustmentId);
      const sid = shopIdOf(req);
      if (sid && existing.shopId !== sid) throw notFound('Stock adjustment not found');
      const row = await reviewAdjustmentUseCase.approve(adjustmentId, req.user.userId);
      audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      res.json({ success: true, data: { adjustment: presentStockAdjustment(row, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const adjustmentId = idParam(req.params.id);
      const existing = await stockAdjustmentRepository.getById(adjustmentId);
      const sid = shopIdOf(req);
      if (sid && existing.shopId !== sid) throw notFound('Stock adjustment not found');
      const row = await reviewAdjustmentUseCase.reject(adjustmentId, req.user.userId);
      audit(req, 'reject', 'stock_adjustment', row.adjustmentId);
      res.json({ success: true, data: { adjustment: presentStockAdjustment(row, effectiveRole(req.user) ?? req.user.role) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new StockAdjustmentController();
