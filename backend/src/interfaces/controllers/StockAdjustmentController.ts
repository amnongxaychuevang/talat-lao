import stockAdjustmentRepository from '../../infrastructure/repositories/StockAdjustmentRepository';
import { isAdmin } from '../../domain/roles';
import { audit, idParam, pageParams } from './http';

// Money (cost, value) only for admin, like stock imports.
function present(row: any, role: string) {
  const admin = isAdmin(role);
  return {
    adjustmentId: row.adjustmentId,
    adjustmentNo: row.adjustmentNo,
    reason: row.reason,
    status: row.status,
    note: row.note,
    createdBy: row.creator?.username ?? null,
    approvedBy: row.approver?.username ?? null,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    ...(admin ? { totalValue: Number(row.totalValue) } : {}),
    items: row.items.map((i: any) => ({
      itemId: i.itemId,
      productId: i.productId,
      sku: i.product.sku,
      name: i.product.name,
      qtyChange: i.qtyChange,
      stockQty: i.product.stockQty,
      ...(admin ? { costPerUnit: Number(row.status === 'approved' ? i.costPerUnit : i.product.costPrice) } : {}),
    })),
  };
}

class StockAdjustmentController {
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const result = await stockAdjustmentRepository.list({ search, page, limit, status: req.query.status || undefined, reason: req.query.reason || undefined });
      res.json({ success: true, data: { ...result, adjustments: result.adjustments.map((r) => present(r, req.user.role)) } });
    } catch (error) {
      next(error);
    }
  }

  // Admin's own adjustments take effect at once; an employee's wait for approval.
  async create(req: any, res: any, next: any) {
    try {
      let row = await stockAdjustmentRepository.create({ lines: req.body.items, reason: req.body.reason, note: req.body.note, createdBy: req.user.userId });
      if (isAdmin(req.user.role)) {
        try {
          row = await stockAdjustmentRepository.approve(row.adjustmentId, req.user.userId);
        } catch (error) {
          // It could not be applied (e.g. not enough stock): leave nothing half-done behind.
          await stockAdjustmentRepository.deletePending(row.adjustmentId);
          throw error;
        }
        audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      }
      audit(req, 'create', 'stock_adjustment', row.adjustmentId, { adjustmentNo: row.adjustmentNo, reason: row.reason });
      res.status(201).json({ success: true, data: { adjustment: present(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const row = await stockAdjustmentRepository.approve(idParam(req.params.id), req.user.userId);
      audit(req, 'approve', 'stock_adjustment', row.adjustmentId, { totalValue: Number(row.totalValue) });
      res.json({ success: true, data: { adjustment: present(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const row = await stockAdjustmentRepository.reject(idParam(req.params.id), req.user.userId);
      audit(req, 'reject', 'stock_adjustment', row.adjustmentId);
      res.json({ success: true, data: { adjustment: present(row, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new StockAdjustmentController();
