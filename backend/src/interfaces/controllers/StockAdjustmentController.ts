import stockAdjustmentRepository from '../../infrastructure/repositories/StockAdjustmentRepository';
import CreateStockAdjustmentUseCase from '../../application/use-cases/stock/CreateStockAdjustmentUseCase';
import ReviewStockAdjustmentUseCase from '../../application/use-cases/stock/ReviewStockAdjustmentUseCase';
import { presentStockAdjustment } from '../../application/presenters/StockPresenter';
import { isAdmin } from '../../domain/roles';
import { audit, idParam, pageParams } from './http';

const reviewAdjustmentUseCase = new ReviewStockAdjustmentUseCase(stockAdjustmentRepository);
const createAdjustmentUseCase = new CreateStockAdjustmentUseCase(stockAdjustmentRepository, reviewAdjustmentUseCase);

class StockAdjustmentController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const result = await stockAdjustmentRepository.list({ search, page, limit, status: req.query.status || undefined, reason: req.query.reason || undefined });
      res.json({ success: true, data: { ...result, adjustments: result.adjustments.map((r) => presentStockAdjustment(r, req.user.role)) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const { row, applied } = await createAdjustmentUseCase.execute(
        { lines: req.body.items, reason: req.body.reason, note: req.body.note },
        { userId: req.user.userId, isAdmin: isAdmin(req.user.role) },
      );
      if (applied) audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      audit(req, 'create', 'stock_adjustment', row.adjustmentId, { adjustmentNo: row.adjustmentNo, reason: row.reason });
      res.status(201).json({ success: true, data: { adjustment: presentStockAdjustment(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const row = await reviewAdjustmentUseCase.approve(idParam(req.params.id), req.user.userId);
      audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      res.json({ success: true, data: { adjustment: presentStockAdjustment(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const row = await reviewAdjustmentUseCase.reject(idParam(req.params.id), req.user.userId);
      audit(req, 'reject', 'stock_adjustment', row.adjustmentId);
      res.json({ success: true, data: { adjustment: presentStockAdjustment(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new StockAdjustmentController();
